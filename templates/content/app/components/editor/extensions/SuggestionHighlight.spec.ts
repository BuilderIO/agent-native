// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { canonicalizeNfm } from "@shared/nfm";
import { markdownSuggestionOperation } from "@shared/suggestion-diff";
import { Schema, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import { EditorState, type Transaction } from "@tiptap/pm/state";
import { EditorView } from "@tiptap/pm/view";
import { ySyncPluginKey } from "@tiptap/y-tiptap";
import { describe, expect, it, vi } from "vitest";

import {
  createObservedSuggestionPresentationTransition,
  retainCommittedSuggestionPresentationTransitions,
  resolveSuggestionPresentationRange,
  suggestionPresentationTransitionKey,
} from "../suggestions/presentation-rebase";

const canonicalizeNfmCalls = vi.hoisted(() => ({
  record: vi.fn<(content: string) => void>(),
}));

vi.mock("@shared/nfm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@shared/nfm")>();
  return {
    ...actual,
    canonicalizeNfm: (content: string) => {
      canonicalizeNfmCalls.record(content);
      return actual.canonicalizeNfm(content);
    },
  };
});

import {
  createCommentHighlightPlugin,
  setCommentHighlights,
} from "./CommentHighlight";
import {
  createSuggestionHighlightPlugin,
  isProvisionalDraftSpec,
  suggestionDecisionHoldsHistory,
  suggestionHighlightKey,
  type SuggestionHighlightSpec,
} from "./SuggestionHighlight";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { group: "block", content: "text*", toDOM: () => ["p", 0] },
    text: {},
  },
  marks: {
    bold: { toDOM: () => ["strong", 0] },
    strong: { toDOM: () => ["strong", 0] },
    emphasis: { toDOM: () => ["em", 0] },
    underline: { toDOM: () => ["u", 0] },
    strike: { toDOM: () => ["s", 0] },
    link: {
      attrs: { href: {} },
      toDOM: (mark) => ["a", { href: mark.attrs.href }, 0],
    },
    notionSpan: {
      attrs: {
        color: { default: null },
        bgColor: { default: null },
        underline: { default: null },
      },
      toDOM: (mark) => ["span", mark.attrs, 0],
    },
  },
});

function doc(text: string): ProseMirrorNode {
  return schema.node("doc", null, [
    schema.node("paragraph", null, text ? schema.text(text) : undefined),
  ]);
}

function state(text = "Before after"): EditorState {
  return EditorState.create({
    doc: doc(text),
    plugins: [createSuggestionHighlightPlugin()],
  });
}

// The server's accepted change reaches the editor over live sync.
function fromLiveSync(transaction: Transaction): Transaction {
  return transaction.setMeta(ySyncPluginKey, { isChangeOrigin: true });
}

function setSpecs(
  editorState: EditorState,
  specs: SuggestionHighlightSpec[],
  activeId: string | null = null,
): EditorState {
  return editorState.apply(
    editorState.tr.setMeta(suggestionHighlightKey, { specs, activeId }),
  );
}

describe("SuggestionHighlight", () => {
  it("keeps unrelated paragraph widgets across observed and confirmed acceptance handoffs", () => {
    const source = "First.\n\nSecond.\n\nThird.\n\nFourth.\n\nFifth.";
    const record = (
      word: string,
      inserted: string,
      status: "pending" | "accepted" = "pending",
    ) => ({
      id: word,
      status,
      operations: [
        markdownSuggestionOperation(
          source,
          source.replace(`${word}.`, `${word}${inserted}.`),
        )!,
      ],
    });
    const first = record("First", " accepted", "accepted");
    const second = record("Second", " accepted");
    const remaining = [
      record("Third", " rejected"),
      record("Fourth", " rejected"),
      record("Fifth", " pending"),
    ];
    const retained = retainCommittedSuggestionPresentationTransitions(
      new Map(),
      [second, ...remaining],
      [first],
    );
    const observed = createObservedSuggestionPresentationTransition([second])!;
    const combined = createObservedSuggestionPresentationTransition([
      first,
      second,
    ])!;
    const confirmed = retainCommittedSuggestionPresentationTransitions(
      retained,
      remaining,
      [{ ...second, status: "accepted" }],
    );
    const mount = document.createElement("div");
    const view = new EditorView(mount, { state: state() });
    try {
      for (const { current, transitions } of [
        {
          current: canonicalizeNfm(first.operations[0]!.after.markdown),
          transitions: retained,
        },
        {
          current: canonicalizeNfm(first.operations[0]!.after.markdown),
          transitions: confirmed,
        },
        { current: canonicalizeNfm(combined.after), transitions: confirmed },
      ]) {
        const canonical = schema.node(
          "doc",
          null,
          current
            .split("\n")
            .map((paragraph) =>
              schema.node("paragraph", null, schema.text(paragraph)),
            ),
        );
        const specs = remaining.flatMap(
          (suggestion): SuggestionHighlightSpec[] => {
            const range = resolveSuggestionPresentationRange(
              current,
              suggestion.operations[0]!,
              transitions.get(suggestionPresentationTransitionKey(suggestion)),
              observed,
            );
            if (!range) return [];
            const paragraph =
              current.slice(0, range.from).split("\n").length - 1;
            return [
              {
                suggestionId: suggestion.id,
                kind: "insert",
                from: range.from + paragraph + 1,
                to: range.to + paragraph + 1,
                insertedText: suggestion.operations[0]!.after.changedText,
              },
            ];
          },
        );
        view.updateState(
          setSpecs(
            EditorState.create({
              doc: canonical,
              plugins: [createSuggestionHighlightPlugin()],
            }),
            specs,
          ),
        );
        expect(
          [...mount.querySelectorAll("[data-suggestion-id]")].map((node) =>
            node.getAttribute("data-suggestion-id"),
          ),
        ).toEqual(["Third", "Fourth", "Fifth"]);
        expect(mount.textContent).toContain(
          "Third rejected.Fourth rejected.Fifth pending.",
        );
        expect(view.state.doc.toJSON()).toEqual(canonical.toJSON());
      }
    } finally {
      view.destroy();
    }
  });

  it.each([
    {
      kind: "insert" as const,
      before: "Old tail",
      after: "New Old tail",
      beforeRange: [0, 0],
      afterRange: [0, 4],
      insertedText: "New ",
    },
    {
      kind: "delete" as const,
      before: "Old tail",
      after: " tail",
      beforeRange: [0, 3],
      afterRange: [0, 0],
      insertedText: "",
    },
    {
      kind: "replace" as const,
      before: "Old tail",
      after: "New tail",
      beforeRange: [0, 3],
      afterRange: [0, 3],
      insertedText: "New",
    },
  ])(
    "settles a $kind at its anchored operation despite an unrelated peer edit",
    ({ kind, before, after, beforeRange, afterRange, insertedText }) => {
      const spec: SuggestionHighlightSpec = {
        suggestionId: "settling",
        kind,
        from: 1,
        to: kind === "insert" ? 1 : 4,
        insertedText,
        settling: true,
        settlingBeforePresentation: {
          source: before,
          from: beforeRange[0]!,
          to: beforeRange[1]!,
        },
        insertedPresentation: {
          source: after,
          from: afterRange[0]!,
          to: afterRange[1]!,
        },
      };
      expect(
        suggestionHighlightKey
          .getState(setSpecs(state(`${after} peer`), [spec]))!
          .decorations.find(),
      ).toHaveLength(0);
      expect(
        suggestionHighlightKey
          .getState(setSpecs(state(before), [spec]))!
          .decorations.find().length,
      ).toBeGreaterThan(0);
    },
  );

  it("does not mistake the accepted text elsewhere for this insertion", () => {
    const spec: SuggestionHighlightSpec = {
      suggestionId: "repeated",
      kind: "insert",
      from: 1,
      to: 1,
      insertedText: "New ",
      settling: true,
      settlingBeforePresentation: {
        source: "Old tail",
        from: 0,
        to: 0,
      },
      insertedPresentation: {
        source: "New Old tail",
        from: 0,
        to: 4,
      },
    };
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("Old tail and New Old tail"), [spec]))!
        .decorations.find().length,
    ).toBeGreaterThan(0);
  });

  it("does not duplicate an accepted insertion at the end of a draft", () => {
    const spec: SuggestionHighlightSpec = {
      suggestionId: "tail-insert",
      kind: "insert",
      from: 7,
      to: 7,
      insertedText: "X",
      settling: true,
      settlingBeforePresentation: {
        source: "Before",
        from: 6,
        to: 6,
      },
      insertedPresentation: {
        source: "BeforeX",
        from: 6,
        to: 7,
      },
    };
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("BeforeX"), [spec]))!
        .decorations.find(),
    ).toHaveLength(0);
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("Before"), [spec]))!
        .decorations.find().length,
    ).toBeGreaterThan(0);
  });

  it("keeps the preview when accepted text only exists at another location", () => {
    const spec: SuggestionHighlightSpec = {
      suggestionId: "other-location",
      kind: "insert",
      from: 7,
      to: 7,
      insertedText: "X",
      settling: true,
      settlingBeforePresentation: {
        source: "Alpha tail",
        from: 6,
        to: 6,
      },
      insertedPresentation: {
        source: "Alpha Xtail",
        from: 6,
        to: 7,
      },
    };
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("Alpha tail and Alpha Xtail"), [spec]))!
        .decorations.find().length,
    ).toBeGreaterThan(0);
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("Alpha Xtail and peer"), [spec]))!
        .decorations.find(),
    ).toHaveLength(0);
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("AlphA tail and Alpha Xtail"), [spec]))!
        .decorations.find().length,
    ).toBeGreaterThan(0);
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("AlphA Xtail"), [spec]))!
        .decorations.find(),
    ).toHaveLength(0);
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("Beta tail and Alpha Xtail"), [spec]))!
        .decorations.find().length,
    ).toBeGreaterThan(0);
    expect(
      suggestionHighlightKey
        .getState(
          setSpecs(state("Beta tail and Alpha Xtail"), [
            { ...spec, from: 21, to: 21 },
          ]),
        )!
        .decorations.find(),
    ).toHaveLength(0);
  });

  it("settles an insertion with peer text at the same boundary", () => {
    const spec: SuggestionHighlightSpec = {
      suggestionId: "same-boundary",
      kind: "insert",
      from: 1,
      to: 1,
      insertedText: "X",
      settling: true,
      settlingBeforePresentation: { source: "target", from: 0, to: 0 },
      insertedPresentation: { source: "Xtarget", from: 0, to: 1 },
    };
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("XYtarget"), [spec]))!
        .decorations.find(),
    ).toHaveLength(0);
  });

  it("does not settle a replacement from identical text elsewhere", () => {
    const spec: SuggestionHighlightSpec = {
      suggestionId: "replaced-elsewhere",
      kind: "replace",
      from: 1,
      to: 4,
      insertedText: "New",
      settling: true,
      settlingBeforePresentation: { source: "Old tail", from: 0, to: 3 },
      insertedPresentation: { source: "New tail", from: 0, to: 3 },
    };
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("Peer tail and New tail"), [spec]))!
        .decorations.find().length,
    ).toBeGreaterThan(0);
    expect(
      suggestionHighlightKey
        .getState(
          setSpecs(state("Peer tail and New tail"), [
            { ...spec, from: 15, to: 18 },
          ]),
        )!
        .decorations.find(),
    ).toHaveLength(0);
  });

  it("keeps a replacement preview while the old text starts with the accepted text", () => {
    const spec: SuggestionHighlightSpec = {
      suggestionId: "prefix-replacement",
      kind: "replace",
      from: 1,
      to: 9,
      insertedText: "New",
      settling: true,
      settlingBeforePresentation: { source: "New York", from: 0, to: 8 },
      insertedPresentation: { source: "New", from: 0, to: 3 },
    };
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("New York peer"), [spec]))!
        .decorations.find().length,
    ).toBeGreaterThan(0);
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("New peer"), [{ ...spec, from: 1, to: 4 }]))!
        .decorations.find(),
    ).toHaveLength(0);
  });

  it("keeps a repeated-text deletion preview until readback proves settlement", () => {
    const spec: SuggestionHighlightSpec = {
      suggestionId: "repeated-deletion",
      kind: "delete",
      from: 1,
      to: 4,
      settling: true,
      settlingBeforePresentation: { source: "foofoo", from: 0, to: 3 },
      insertedPresentation: { source: "foo", from: 0, to: 0 },
    };
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("foofoo peer"), [spec]))!
        .decorations.find().length,
    ).toBeGreaterThan(0);
    expect(
      suggestionHighlightKey
        .getState(setSpecs(state("foo peer"), [spec]))!
        .decorations.find().length,
    ).toBeGreaterThan(0);
    expect(
      suggestionHighlightKey
        .getState(
          setSpecs(state("foo peer"), [
            { ...spec, settlingReadbackContent: "foo peer" },
          ]),
        )!
        .decorations.find(),
    ).toHaveLength(0);
  });

  it("canonicalizes each unique settling comparison once per decoration build", () => {
    canonicalizeNfmCalls.record.mockClear();
    const makeSpec = (
      suggestionId: string,
      insertedSource: string,
    ): SuggestionHighlightSpec => ({
      suggestionId,
      kind: "insert",
      from: 0,
      to: 0,
      insertedText: "not present",
      insertedPresentation: {
        source: insertedSource,
        from: 0,
        to: insertedSource.length,
      },
      settlingReadbackContent: "shared readback",
      settling: true,
    });

    setSpecs(state("current document"), [
      makeSpec("first", "shared proposal"),
      makeSpec("second", "shared proposal"),
      makeSpec("third", "another proposal"),
      makeSpec("fourth", "current document"),
    ]);

    const normalizedInputs = canonicalizeNfmCalls.record.mock.calls.map(
      ([content]) => content,
    );
    expect(normalizedInputs).toHaveLength(4);
    expect(
      normalizedInputs.filter((content) => content === "shared proposal"),
    ).toHaveLength(1);
    expect(
      normalizedInputs.filter((content) => content === "another proposal"),
    ).toHaveLength(1);
    expect(
      normalizedInputs.filter((content) => content === "shared readback"),
    ).toHaveLength(1);
    expect(
      normalizedInputs.filter((content) => content === "current document"),
    ).toHaveLength(1);
  });

  it("renders same-id settling spans independently after a document transaction", () => {
    const makeSpec = (
      from: number,
      to: number,
      deletedText: string,
      insertedText: string,
    ): SuggestionHighlightSpec => ({
      suggestionId: "multi-span",
      kind: "replace",
      from,
      to,
      insertedText,
      deletedText,
      settling: true,
      settlingBeforePresentation: {
        source: deletedText,
        from: 0,
        to: deletedText.length,
      },
      insertedPresentation: {
        source: insertedText,
        from: 0,
        to: insertedText.length,
      },
    });
    const view = new EditorView(document.createElement("div"), {
      state: setSpecs(state("abcdef"), [
        makeSpec(1, 3, "bc", "first proposal"),
        makeSpec(4, 6, "de", "second proposal"),
      ]),
    });

    try {
      view.dispatch(view.state.tr.insertText("!", 7));

      expect(view.state.doc.textContent).toBe("abcdef!");
      expect(
        Array.from(
          view.dom.querySelectorAll<HTMLElement>(".suggestion-settling-text"),
          (widget) => widget.textContent,
        ),
      ).toEqual(["first proposal", "second proposal"]);
    } finally {
      view.destroy();
    }
  });

  it.each([
    {
      label: "bold",
      afterText: "**Echo**",
      mark: () => schema.marks.bold.create(),
    },
    {
      label: "link",
      afterText: "[Echo](https://example.test)",
      mark: () => schema.marks.link.create({ href: "https://example.test" }),
    },
    {
      label: "color",
      afterText: '<span color="red">Echo</span>',
      mark: () => schema.marks.notionSpan.create({ color: "red" }),
    },
    {
      label: "colored underline",
      afterText: '<span color="red" underline="true">Echo</span>',
      mark: () =>
        schema.marks.notionSpan.create({ color: "red", underline: "true" }),
    },
  ])(
    "settles accepted $label formatting at its anchor after an unrelated peer suffix",
    ({ afterText, mark }) => {
      const before = "Echo sample.";
      const after = `${afterText} sample.`;
      const spec: SuggestionHighlightSpec = {
        suggestionId: `format-${afterText}`,
        kind: "replace",
        from: 1,
        to: 5,
        insertedText: afterText,
        settling: true,
        settlingBeforePresentation: { source: before, from: 0, to: 4 },
        insertedPresentation: {
          source: after,
          from: 0,
          to: afterText.length,
        },
      };
      const view = new EditorView(document.createElement("div"), {
        state: setSpecs(state(before), [spec]),
      });

      try {
        view.dispatch(view.state.tr.insertText(" peer", 13));
        expect(
          view.dom.querySelector(".suggestion-settling-text"),
        ).not.toBeNull();

        view.dispatch(fromLiveSync(view.state.tr.addMark(1, 5, mark())));

        expect(view.state.doc.textContent).toBe("Echo sample. peer");
        expect(view.dom.querySelector(".suggestion-settling-text")).toBeNull();
      } finally {
        view.destroy();
      }
    },
  );

  it("keeps a formatted prefix replacement pending until its full range changes", () => {
    const before = "**New York** peer";
    const after = "**New** peer";
    const strong = schema.marks.bold.create();
    const spec: SuggestionHighlightSpec = {
      suggestionId: "shrink-prefix",
      kind: "replace",
      from: 1,
      to: 9,
      insertedText: "**New**",
      settling: true,
      settlingBeforePresentation: { source: before, from: 0, to: 12 },
      insertedPresentation: { source: after, from: 0, to: 7 },
    };
    const editorState = EditorState.create({
      doc: schema.node("doc", null, [
        schema.node("paragraph", null, [
          schema.text("New York", [strong]),
          schema.text(" peer"),
        ]),
      ]),
      plugins: [createSuggestionHighlightPlugin()],
    });
    const view = new EditorView(document.createElement("div"), {
      state: setSpecs(editorState, [spec]),
    });

    try {
      view.dispatch(view.state.tr.insertText("!", 14));
      expect(
        view.dom.querySelector(".suggestion-settling-text"),
      ).not.toBeNull();

      view.dispatch(
        fromLiveSync(view.state.tr)
          .replaceWith(1, 9, schema.text("New", [strong]))
          .setMeta(suggestionHighlightKey, {
            specs: [{ ...spec, from: 1, to: 4 }],
          }),
      );

      expect(view.state.doc.textContent).toBe("New peer!");
      expect(view.dom.querySelector(".suggestion-settling-text")).toBeNull();
    } finally {
      view.destroy();
    }
  });

  it("does not let the old-text prefix guard block a completed expansion", () => {
    const before = "New peer";
    const after = "New York peer";
    const spec: SuggestionHighlightSpec = {
      suggestionId: "expand-prefix",
      kind: "replace",
      from: 1,
      to: 4,
      insertedText: "New York",
      settling: true,
      settlingBeforePresentation: { source: before, from: 0, to: 3 },
      insertedPresentation: { source: after, from: 0, to: 8 },
    };
    const view = new EditorView(document.createElement("div"), {
      state: setSpecs(state(before), [spec]),
    });

    try {
      view.dispatch(view.state.tr.insertText("!", 9));
      expect(
        view.dom.querySelector(".suggestion-settling-text"),
      ).not.toBeNull();

      view.dispatch(
        fromLiveSync(view.state.tr)
          .replaceWith(1, 4, schema.text("New York"))
          .setMeta(suggestionHighlightKey, {
            specs: [{ ...spec, from: 1, to: 9 }],
          }),
      );

      expect(view.state.doc.textContent).toBe("New York peer!");
      expect(view.dom.querySelector(".suggestion-settling-text")).toBeNull();
    } finally {
      view.destroy();
    }
  });

  it("keeps deletions quiet at rest and readable but struck on hover, focus, or selection", () => {
    const css = readFileSync(resolve(process.cwd(), "app/global.css"), {
      encoding: "utf8",
    });

    expect(css).toMatch(
      /\.content-editor \.suggestion-delete\s*\{[^}]*color: hsl\(var\(--muted-foreground\)\);[^}]*text-decoration: line-through;/,
    );
    expect(css).toMatch(
      /\.content-editor \.suggestion-delete:hover,[\s\S]*?\.content-editor \.suggestion-delete-widget:focus-visible\s*\{[^}]*color: hsl\(var\(--foreground\)\);/,
    );
    // Selected removed text drops the selection's underline, which marks the
    // new text, and stays struck so it can't be read as the replacement.
    expect(css).toMatch(
      /\.content-editor \.suggestion-delete\.suggestion-highlight--active,[\s\S]*?\.content-editor \.suggestion-delete-widget\.suggestion-highlight--active\s*\{[^}]*box-shadow: none;[^}]*color: hsl\(var\(--foreground\)\);[^}]*text-decoration: line-through;/,
    );

    const pointerAndFocusState = css.match(
      /\.content-editor \.suggestion-delete:hover,[\s\S]*?\.content-editor \.suggestion-delete-widget:focus-visible\s*\{([^}]*)\}/,
    )?.[1];
    const selectedState = css.match(
      /\.content-editor \.suggestion-delete\.suggestion-highlight--active,[\s\S]*?\.content-editor \.suggestion-delete-widget\.suggestion-highlight--active\s*\{([^}]*)\}/,
    )?.[1];
    expect(pointerAndFocusState).not.toMatch(/text-decoration: none;/);
    expect(`${pointerAndFocusState}\n${selectedState}`).not.toMatch(
      /(?:font-size|line-height|margin|padding|border-width):/,
    );
  });

  it("marks the active inserted words over an insertion's resting look", () => {
    const css = readFileSync(resolve(process.cwd(), "app/global.css"), {
      encoding: "utf8",
    });
    const resting = css.match(
      /\.content-editor \.suggestion-insert\[data-suggestion-widget\],[\s\S]*?\{([^}]*)\}/,
    )?.[1];
    const active = css.match(
      /\.content-editor\s+\.suggestion-insert\.suggestion-inline-widget\.suggestion-highlight--active\[data-suggestion-widget\],[\s\S]*?\{([^}]*)\}/,
    )?.[1];

    expect(resting).toContain("background: hsl(var(--suggestion) / 0.12);");
    expect(active).toContain("background: hsl(var(--suggestion) / 0.16);");
    expect(active).toContain(
      "box-shadow: inset 0 -2px hsl(var(--suggestion));",
    );
    expect(css).not.toMatch(
      /\.suggestion-insert\.suggestion-highlight--active/,
    );
    expect(css).toMatch(
      /\.content-editor\s+\.suggestion-block-widget\.suggestion-highlight--active\[data-suggestion-widget\]\s*\{\s*box-shadow: inset 3px 0 hsl\(var\(--suggestion\)\);/,
    );
    expect(css).toMatch(
      /\.content-editor\s+\.suggestion-block-widget\.suggestion-highlight--active\[data-suggestion-widget\]:not\(\s*\.suggestion-delete-widget\s*\)\s*\{\s*text-decoration: none;\s*\}/,
    );
  });

  it("sets new words apart from the whole words they replace", () => {
    const css = readFileSync(resolve(process.cwd(), "app/global.css"), {
      encoding: "utf8",
    });
    expect(css).toMatch(
      /\.content-editor\s+\.suggestion-inline-widget\.suggestion-insert--spaced\[data-suggestion-widget\]\s*\{[^}]*margin-inline-start: 0\.55em;/,
    );

    const text = "Clips keeps the recording you already made. Colour";
    const insertion = (from: number, to: number, insertedText: string) => {
      const widget = suggestionHighlightKey
        .getState(
          setSpecs(state(text), [
            {
              suggestionId: "replace",
              kind: "replace",
              from,
              to,
              insertedText,
            },
          ]),
        )!
        .decorations.find()
        .find((deco) => deco.spec.key?.startsWith("replace:inserted:")) as any;
      return widget.type.toDOM() as HTMLElement;
    };
    // "Clips keeps … made" runs to just before the full stop.
    expect(
      insertion(1, 43, "No special recording mode needed").className,
    ).toContain("suggestion-insert--spaced");
    // "ou" in "Colour" is part of a word.
    expect(insertion(48, 50, "o").className).not.toContain(
      "suggestion-insert--spaced",
    );
    // New text that starts with its own space needs no more room.
    expect(insertion(1, 6, " Clip").className).not.toContain(
      "suggestion-insert--spaced",
    );
  });

  it("makes paragraph boundaries visible in saved insertion widgets", () => {
    const editorState = setSpecs(state(), [
      {
        suggestionId: "paragraph",
        kind: "insert",
        from: 1,
        to: 1,
        insertedText: "New paragraph\n\n",
      },
    ]);
    const mount = document.createElement("div");
    const view = new EditorView(mount, { state: editorState });
    expect(mount.querySelector("[data-suggestion-widget]")?.textContent).toBe(
      "New paragraph↵↵",
    );
    view.destroy();
  });

  describe("whole suggested lines", () => {
    const listSchema = new Schema({
      nodes: {
        doc: { content: "block+" },
        paragraph: { group: "block", content: "text*", toDOM: () => ["p", 0] },
        bulletList: {
          group: "block",
          content: "listItem+",
          toDOM: () => ["ul", 0],
        },
        orderedList: {
          group: "block",
          content: "listItem+",
          toDOM: () => ["ol", 0],
        },
        listItem: { content: "paragraph block*", toDOM: () => ["li", 0] },
        text: {},
      },
    });
    const listItem = (text: string, ...children: ProseMirrorNode[]) =>
      listSchema.node("listItem", null, [
        listSchema.node("paragraph", null, listSchema.text(text)),
        ...children,
      ]);
    const list = (type: string, ...items: ProseMirrorNode[]) =>
      listSchema.node(type, null, items);

    // A saved suggestion adding `line` right after the text `anchor`.
    function lineAfter(
      blocks: ProseMirrorNode[],
      anchor: string,
      source: string,
      line: string,
    ): SuggestionHighlightSpec {
      let point = -1;
      listSchema.node("doc", null, blocks).descendants((node, offset) => {
        if (node.text === anchor) point = offset + anchor.length;
      });
      const from = source.indexOf(line);
      return {
        suggestionId: "line",
        kind: "add_block",
        from: point,
        to: point,
        insertedText: line,
        insertedPresentation: { source, from, to: from + line.length },
      };
    }

    function mounted(
      blocks: ProseMirrorNode[],
      specs: SuggestionHighlightSpec[],
    ) {
      const editorState = EditorState.create({
        doc: blocks[0]!.type.schema.node("doc", null, blocks),
        plugins: [createSuggestionHighlightPlugin()],
      });
      const mount = document.createElement("div");
      const view = new EditorView(mount, {
        state: setSpecs(editorState, specs),
      });
      return { view, mount };
    }

    const paragraph = (text: string) =>
      schema.node("paragraph", null, schema.text(text));

    // The DOM between paragraphs: each block's tag, classes, and text.
    function blocks(mount: HTMLElement) {
      return Array.from(
        mount.querySelector(".ProseMirror")!.children,
        (child) =>
          `${child.tagName.toLowerCase()}${
            child.classList.contains("suggestion-block-widget") ? ".widget" : ""
          } ${child.textContent}`,
      );
    }

    it("draws a saved new paragraph after the one it continues", () => {
      const source = "Alpha one. More.\nAlpha two.\nBravo two.";
      const from = "Alpha one.".length;
      const to = source.indexOf("\nBravo");
      const { view, mount } = mounted(
        [paragraph("Alpha one."), paragraph("Bravo two.")],
        [
          {
            suggestionId: "continued",
            kind: "add_block",
            from: 1 + from,
            to: 1 + from,
            insertedText: source.slice(from, to),
            insertedPresentation: { source, from, to },
          },
        ],
      );
      try {
        expect(blocks(mount)).toEqual([
          "p Alpha one. More.",
          "div.widget Alpha two.",
          "p Bravo two.",
        ]);
        expect(mount.textContent).not.toContain("↵");
        const widgets = mount.querySelectorAll(
          '[data-suggestion-id="continued"]',
        );
        expect(widgets).toHaveLength(2);
        expect(widgets[1]!.querySelector("p")?.textContent).toBe("Alpha two.");
      } finally {
        view.destroy();
      }
    });

    it("draws a saved paragraph before the block it precedes", () => {
      const source = "Alpha one.\nInserted words\nBravo two.";
      const from = "Alpha one.\n".length;
      const to = source.indexOf("Bravo");
      const { view, mount } = mounted(
        [paragraph("Alpha one."), paragraph("Bravo two.")],
        [
          {
            suggestionId: "before",
            kind: "add_block",
            from: 13,
            to: 13,
            insertedText: source.slice(from, to),
            insertedPresentation: { source, from, to },
          },
        ],
      );
      try {
        expect(blocks(mount)).toEqual([
          "p Alpha one.",
          "div.widget Inserted words",
          "p Bravo two.",
        ]);
      } finally {
        view.destroy();
      }
    });

    it.each([
      [
        "callout",
        '<callout icon="💡">\n\tFirst line.\n\tNew line.\n</callout>',
      ],
      [
        "toggle",
        "<details>\n<summary>Title</summary>\n\tFirst line.\n\tNew line.\n</details>",
      ],
    ])(
      "draws a saved last line of a %s inside it, below the line before",
      (_, source) => {
        const boxSchema = new Schema({
          nodes: {
            doc: { content: "block+" },
            paragraph: {
              group: "block",
              content: "text*",
              toDOM: () => ["p", 0],
            },
            box: {
              group: "block",
              content: "block+",
              toDOM: () => ["aside", 0],
            },
            text: {},
          },
        });
        const prose = (text: string) =>
          boxSchema.node("paragraph", null, boxSchema.text(text));
        const from = source.indexOf("\tNew line.");
        const to = source.indexOf("</", from);
        // The point is the end of the box's first line, as the page places it.
        const point = 2 + "First line.".length;
        const { view, mount } = mounted(
          [
            boxSchema.node("box", null, [prose("First line.")]),
            prose("After."),
          ],
          [
            {
              suggestionId: "last",
              kind: "add_block",
              from: point,
              to: point,
              insertedText: source.slice(from, to),
              insertedPresentation: { source, from, to },
            },
          ],
        );
        try {
          expect(
            Array.from(
              mount.querySelector("aside")!.children,
              (child) =>
                `${child.tagName.toLowerCase()}${
                  child.classList.contains("suggestion-block-widget")
                    ? ".widget"
                    : ""
                } ${child.textContent}`,
            ),
          ).toEqual(["p First line.", "div.widget New line."]);
          expect(mount.textContent).not.toContain("⇥");
        } finally {
          view.destroy();
        }
      },
    );

    it("keeps lines inline when text that follows them can't go after them", () => {
      const boxSchema = new Schema({
        nodes: {
          doc: { content: "block+" },
          paragraph: {
            group: "block",
            content: "text*",
            toDOM: () => ["p", 0],
          },
          box: { group: "block", content: "block+", toDOM: () => ["aside", 0] },
          text: {},
        },
      });
      const prose = (text: string) =>
        boxSchema.node("paragraph", null, boxSchema.text(text));
      const source =
        '<callout icon="💡">\n\tFirst line.\n\tNew line.\n\tXY.\n</callout>';
      const from = source.indexOf("\tNew line.");
      const to = source.indexOf("Y.", from);
      // The "X" that starts the next line would be drawn at the point, before
      // the new line, if the line went after the block the point ends.
      const point = 2 + "First line.".length;
      const { view, mount } = mounted(
        [boxSchema.node("box", null, [prose("First line."), prose("Y.")])],
        [
          {
            suggestionId: "tail",
            kind: "add_block",
            from: point,
            to: point,
            insertedText: source.slice(from, to),
            insertedPresentation: { source, from, to },
          },
        ],
      );
      try {
        expect(mount.querySelector(".suggestion-block-widget")).toBeNull();
        expect(mount.querySelector("aside")!.children).toHaveLength(2);
      } finally {
        view.destroy();
      }
    });

    it("keeps text that splits a line inline with a real line break", () => {
      const source = "Alpha X\nY one.";
      const { view, mount } = mounted(
        [paragraph("Alpha one.")],
        [
          {
            suggestionId: "split",
            kind: "add_block",
            from: 7,
            to: 7,
            insertedText: "X\nY ",
            insertedPresentation: { source, from: 6, to: 10 },
          },
        ],
      );
      try {
        const widget = mount.querySelector('[data-suggestion-id="split"]')!;
        expect(widget.tagName).toBe("SPAN");
        expect(widget.innerHTML).toBe("X<br>Y ");
      } finally {
        view.destroy();
      }
    });

    describe("code", () => {
      const codeSchema = new Schema({
        nodes: {
          doc: { content: "block+" },
          paragraph: {
            group: "block",
            content: "text*",
            toDOM: () => ["p", 0],
          },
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
      const code = (text: string) =>
        codeSchema.node("codeBlock", null, codeSchema.text(text));
      const prose = (text: string) =>
        codeSchema.node("paragraph", null, codeSchema.text(text));

      it("keeps a line added to a code block inside it", () => {
        const source = "```\nx = 1\n# note\n```\n\nAfter.";
        const from = source.indexOf("\n# note");
        const { view, mount } = mounted(
          [code("x = 1"), prose("After.")],
          [
            {
              suggestionId: "code-line",
              kind: "add_block",
              from: 6,
              to: 6,
              insertedText: "\n# note",
              insertedPresentation: { source, from, to: from + 7 },
            },
          ],
        );
        try {
          expect(mount.querySelector("h1")).toBeNull();
          expect(blocks(mount)).toEqual(["pre x = 1↵# note", "p After."]);
          expect(
            mount.querySelector('pre [data-suggestion-id="code-line"]'),
          ).not.toBeNull();
        } finally {
          view.destroy();
        }
      });

      // The spot ProseMirror hands the browser for a caret at this position.
      // Chrome types before the line break when the widget comes after it.
      function caretFollowsWidget(view: EditorView, position: number) {
        const { node, offset } = view.domAtPos(position, -1);
        const before = node.childNodes[offset - 1];
        return (
          before instanceof HTMLElement &&
          before.classList.contains("suggestion-inline-widget")
        );
      }

      it.each<[string, Partial<SuggestionHighlightSpec>]>([
        ["a new line", { kind: "insert", insertedText: "\n" }],
        ["an insertion", { kind: "insert", insertedText: "y = 2\n" }],
        [
          "an accepted line",
          { kind: "insert", insertedText: "y = 2\n", settling: true },
        ],
        ["a deletion", { kind: "delete", deletedText: "y = 2\n" }],
      ])(
        "keeps the caret after %s at the start of a code line",
        (_label, spec) => {
          const { view } = mounted(
            [code("x = 1\nz = 3"), prose("After.")],
            [
              {
                suggestionId: "line-start",
                from: 7,
                to: 7,
                kind: "insert",
                ...spec,
              },
            ],
          );
          try {
            expect(caretFollowsWidget(view, 7)).toBe(true);
          } finally {
            view.destroy();
          }
        },
      );

      it("keeps the caret before a widget inside a code line", () => {
        const { view } = mounted(
          [code("x = 1\nz = 3"), prose("After.")],
          [
            {
              suggestionId: "mid-line",
              kind: "insert",
              from: 8,
              to: 8,
              insertedText: "y",
            },
          ],
        );
        try {
          expect(caretFollowsWidget(view, 8)).toBe(false);
        } finally {
          view.destroy();
        }
      });

      it("moves a widget when the line break before it goes away", () => {
        const { view } = mounted(
          [code("x = 1\nz = 3"), prose("After.")],
          [
            {
              suggestionId: "line-start",
              kind: "insert",
              from: 7,
              to: 7,
              insertedText: "y",
            },
          ],
        );
        try {
          expect(caretFollowsWidget(view, 7)).toBe(true);
          view.dispatch(view.state.tr.insertText("-", 6, 7));
          expect(caretFollowsWidget(view, 7)).toBe(false);
        } finally {
          view.destroy();
        }
      });

      it.each(["```", "~~~", "$$"])(
        "keeps the lines of a new %s block out of block widgets",
        (fence) => {
          const source = `Alpha.\n\n${fence}\n# note\n${fence}\n\nBravo.`;
          const from = "Alpha.".length;
          const to = source.indexOf("\n\nBravo");
          const { view, mount } = mounted(
            [prose("Alpha."), prose("Bravo.")],
            [
              {
                suggestionId: "code-block",
                kind: "add_block",
                from: 7,
                to: 7,
                insertedText: source.slice(from, to),
                insertedPresentation: { source, from, to },
              },
            ],
          );
          try {
            expect(mount.querySelector("h1")).toBeNull();
            expect(mount.querySelector(".suggestion-block-widget")).toBeNull();
          } finally {
            view.destroy();
          }
        },
      );
    });

    it("draws a new list item among the items", () => {
      const source = "- One\n- New\n- Two";
      const item = (text: string) =>
        listSchema.node("listItem", null, [
          listSchema.node("paragraph", null, listSchema.text(text)),
        ]);
      const { view, mount } = mounted(
        [listSchema.node("bulletList", null, [item("One"), item("Two")])],
        [
          {
            suggestionId: "item",
            kind: "add_block",
            from: 6,
            to: 6,
            insertedText: "\n- New",
            insertedPresentation: { source, from: 5, to: 11 },
          },
        ],
      );
      try {
        const list = mount.querySelector("ul")!;
        expect(Array.from(list.children, (child) => child.textContent)).toEqual(
          ["One", "New", "Two"],
        );
        expect(list.children[1]!.tagName).toBe("LI");
        expect(list.children[1]!.classList).toContain(
          "suggestion-block-widget",
        );
        expect(list.textContent).not.toContain("- ");
        // It stays a list item; its content is the button.
        expect(list.children[1]!.hasAttribute("role")).toBe(false);
        expect(list.children[1]!.firstElementChild?.getAttribute("role")).toBe(
          "button",
        );
      } finally {
        view.destroy();
      }
    });

    it("spells out where a link on a suggested line points", () => {
      const flat = [list("bulletList", listItem("One"))];
      const { view, mount } = mounted(flat, [
        lineAfter(
          flat,
          "One",
          "- One\n- [Docs](https://docs.test)",
          "\n- [Docs](https://docs.test)",
        ),
      ]);
      try {
        expect(
          mount.querySelector(".suggestion-block-widget")?.textContent,
        ).toBe("Docs (https://docs.test)");
      } finally {
        view.destroy();
      }
    });

    it("draws a suggested bullet beside a numbered list, never inside it", () => {
      const numbered = [list("orderedList", listItem("One"), listItem("Two"))];
      const inside = mounted(numbered, [
        lineAfter(numbered, "One", "1. One\n- New\n2. Two", "\n- New"),
      ]);
      const after = mounted(numbered, [
        lineAfter(numbered, "Two", "1. One\n2. Two\n- New", "\n- New"),
      ]);
      try {
        // Between two numbered items it can't be drawn as one of them.
        expect(
          inside.mount.querySelector(".suggestion-block-widget"),
        ).toBeNull();
        expect(inside.mount.querySelector("ol")!.children).toHaveLength(2);
        // After the last one it starts a bulleted list of its own.
        expect(blocks(after.mount)).toEqual(["ol OneTwo", "div.widget New"]);
        expect(
          after.mount.querySelector(".suggestion-block-widget ul")?.textContent,
        ).toBe("New");
      } finally {
        inside.view.destroy();
        after.view.destroy();
      }
    });

    it("draws a suggested list item at its own depth", () => {
      const flat = [list("bulletList", listItem("One"), listItem("Two"))];
      const child = mounted(flat, [
        lineAfter(flat, "One", "- One\n\t- Child\n- Two", "\n\t- Child"),
      ]);
      const nested = [
        list(
          "bulletList",
          listItem("One", list("bulletList", listItem("Child"))),
          listItem("Two"),
        ),
      ];
      const back = mounted(nested, [
        lineAfter(nested, "Child", "- One\n\t- Child\n- New\n- Two", "\n- New"),
      ]);
      try {
        // A first child item nests under the item it follows.
        const outer = child.mount.querySelector(".ProseMirror > ul")!;
        expect(Array.from(outer.children, (item) => item.textContent)).toEqual([
          "OneChild",
          "Two",
        ]);
        expect(
          outer.children[0]!.querySelector(".suggestion-block-widget ul")
            ?.textContent,
        ).toBe("Child");
        expect(child.mount.textContent).not.toContain("⇥");
        // An item after a nested one goes back out to the outer list.
        const items = back.mount.querySelector(".ProseMirror > ul")!.children;
        expect(Array.from(items, (item) => item.textContent)).toEqual([
          "OneChild",
          "New",
          "Two",
        ]);
        expect(items[1]!.classList).toContain("suggestion-block-widget");
      } finally {
        child.view.destroy();
        back.view.destroy();
      }
    });

    it("keeps each line's number in a suggested new numbered list", () => {
      const source = "Alpha one.\n1. One\n2. Two\nBravo two.";
      const from = "Alpha one.".length;
      const to = source.indexOf("\nBravo");
      const { view, mount } = mounted(
        [paragraph("Alpha one."), paragraph("Bravo two.")],
        [
          {
            suggestionId: "numbered",
            kind: "add_block",
            from: 1 + from,
            to: 1 + from,
            insertedText: source.slice(from, to),
            insertedPresentation: { source, from, to },
          },
        ],
      );
      try {
        expect(
          Array.from(
            mount.querySelectorAll(".suggestion-block-widget ol"),
            (list) => `${list.getAttribute("start")} ${list.textContent}`,
          ),
        ).toEqual(["1 One", "2 Two"]);
      } finally {
        view.destroy();
      }
    });

    it("shows a suggested empty paragraph as a pilcrow block", () => {
      const source = "Alpha one.\n<empty-block/>\nBravo two.";
      const from = "Alpha one.".length;
      const to = source.indexOf("\nBravo");
      const { view, mount } = mounted(
        [paragraph("Alpha one."), paragraph("Bravo two.")],
        [
          {
            suggestionId: "empty",
            kind: "add_block",
            from: 11,
            to: 11,
            insertedText: source.slice(from, to),
            insertedPresentation: { source, from, to },
          },
        ],
      );
      try {
        expect(blocks(mount)).toEqual([
          "p Alpha one.",
          "div.widget ¶",
          "p Bravo two.",
        ]);
      } finally {
        view.destroy();
      }
    });

    it("draws a drafted paragraph deletion as its own block, not glued to the next", () => {
      const source = "Alpha one.\nBravo two.\nCharlie three.";
      const from = "Alpha one.\n".length;
      const to = source.indexOf("Charlie");
      const { view, mount } = mounted(
        [paragraph("Alpha one."), paragraph("Charlie three.")],
        [
          {
            suggestionId: "draft-delete",
            kind: "delete",
            from: 13,
            to: 13,
            deletedText: source.slice(from, to),
            deletedPresentation: { source, from, to },
            editableBoundary: true,
          },
        ],
      );
      try {
        expect(blocks(mount)).toEqual([
          "p Alpha one.",
          "div.widget Bravo two.",
          "p Charlie three.",
        ]);
        const widget = mount.querySelector(".suggestion-block-widget")!;
        expect(widget.classList).toContain("suggestion-delete-widget");
        expect(widget.getAttribute("data-suggestion-edit-boundary")).toBe(
          "true",
        );
        expect(widget.getAttribute("data-suggestion-position")).toBe("13");
        expect(widget.hasAttribute("tabindex")).toBe(false);
      } finally {
        view.destroy();
      }
    });

    it("marks every whole paragraph a saved deletion removes", () => {
      const { view, mount } = mounted(
        [
          paragraph("Alpha one."),
          paragraph("Bravo two."),
          paragraph("Charlie three."),
        ],
        [
          {
            suggestionId: "saved-delete",
            kind: "delete",
            from: 13,
            to: 25,
          },
        ],
      );
      try {
        expect(
          Array.from(mount.querySelectorAll("p"), (element) =>
            element.classList.contains("suggestion-delete-block"),
          ),
        ).toEqual([false, true, false]);
      } finally {
        view.destroy();
      }
    });

    it("lets the caret land beside a saved insertion while suggesting", () => {
      const { view, mount } = mounted(
        [paragraph("Alpha one.")],
        [
          {
            suggestionId: "saved",
            kind: "insert",
            from: 6,
            to: 6,
            insertedText: " new",
            editableBoundary: true,
          },
        ],
      );
      try {
        const widget = mount.querySelector('[data-suggestion-id="saved"]')!;
        expect(widget.hasAttribute("tabindex")).toBe(false);
        expect(widget.hasAttribute("role")).toBe(false);
        expect(widget.getAttribute("data-suggestion-edit-boundary")).toBe(
          "true",
        );
        expect(widget.getAttribute("data-suggestion-position")).toBe("6");
      } finally {
        view.destroy();
      }
    });

    it("moves a drafted deletion's caret spot with text typed before it", () => {
      const { view, mount } = mounted(
        [paragraph("Alpha one.")],
        [
          {
            suggestionId: "gone",
            kind: "delete",
            from: 6,
            to: 6,
            deletedText: " gone",
            editableBoundary: true,
          },
        ],
      );
      try {
        view.dispatch(view.state.tr.insertText("XY", 1));
        expect(
          mount
            .querySelector('[data-suggestion-id="gone"]')!
            .getAttribute("data-suggestion-position"),
        ).toBe("8");
      } finally {
        view.destroy();
      }
    });
  });

  it("preserves boundary whitespace in insertion and deletion widgets", () => {
    const css = readFileSync(resolve(process.cwd(), "app/global.css"), {
      encoding: "utf8",
    });
    expect(css).toMatch(
      /\.content-editor \.suggestion-inline-widget\[data-suggestion-widget\]\s*\{[^}]*white-space: break-spaces;/,
    );

    const editorState = setSpecs(state(), [
      {
        suggestionId: "insert-space",
        kind: "insert",
        from: 1,
        to: 1,
        insertedText: " extra ",
      },
      {
        suggestionId: "delete-space",
        kind: "delete",
        from: 7,
        to: 7,
        deletedText: " removed ",
      },
    ]);
    const decorations = suggestionHighlightKey
      .getState(editorState)!
      .decorations.find();
    const insert = decorations.find((decoration) =>
      decoration.spec.key?.startsWith("insert-space:inserted:"),
    ) as any;
    const deletion = decorations.find((decoration) =>
      decoration.spec.key.includes("delete-space"),
    ) as any;

    expect(insert.type.toDOM().textContent).toBe(" extra ");
    expect(insert.type.toDOM().hasAttribute("data-suggestion-widget")).toBe(
      true,
    );
    expect(deletion.type.toDOM().textContent).toBe(" removed ");
    expect(deletion.type.toDOM().hasAttribute("data-suggestion-widget")).toBe(
      true,
    );
  });

  it("makes contextual whitespace-only insertion and deletion widgets visible", () => {
    const source = "a \tb";
    const context = { source, from: 1, to: 3 };
    const editorState = setSpecs(state(), [
      {
        suggestionId: "context-insert-space",
        kind: "insert",
        from: 1,
        to: 1,
        insertedText: " \t",
        insertedPresentation: context,
      },
      {
        suggestionId: "context-delete-space",
        kind: "delete",
        from: 7,
        to: 7,
        deletedText: " \t",
        deletedPresentation: context,
      },
    ]);
    const decorations = suggestionHighlightKey
      .getState(editorState)!
      .decorations.find();
    const insert = decorations.find((decoration) =>
      decoration.spec.key?.startsWith("context-insert-space:inserted:"),
    ) as any;
    const deletion = decorations.find((decoration) =>
      decoration.spec.key.includes("context-delete-space"),
    ) as any;

    expect(insert.type.toDOM().textContent).toBe("·⇥");
    expect(deletion.type.toDOM().textContent).toBe("·⇥");
  });

  it("strikes a deleted link's words without spelling out where it pointed", () => {
    const source = "Read the [park rules](https://example.com/rules) first.";
    const from = source.indexOf("[park");
    const to = source.indexOf(" first");
    const editorState = setSpecs(state(), [
      {
        suggestionId: "deleted-link",
        kind: "delete",
        from: 7,
        to: 7,
        deletedText: source.slice(from, to),
        deletedPresentation: { source, from, to },
      },
    ]);
    const deletion = suggestionHighlightKey
      .getState(editorState)
      ?.decorations.find()
      .find((decoration) => decoration.spec.key.includes("deleted-link"));
    const dom = (
      deletion as unknown as { type: { toDOM(): HTMLElement } } | undefined
    )?.type.toDOM();
    expect(dom?.textContent).toBe("park rules");
  });

  it.each([
    ["`Ec`<br>`ho`", ["Ec", "ho"], 1],
    ["`Ec<br>ho`", ["Ec<br>ho"], 0],
  ])(
    "shows contextual code %j in widgets as the page reads it",
    (source, codes, breaks) => {
      const editorState = setSpecs(state(), [
        {
          suggestionId: "context-code-break",
          kind: "insert",
          from: 1,
          to: 1,
          insertedText: source,
          insertedPresentation: {
            source,
            from: 0,
            to: source.length,
          },
        },
      ]);
      const [widget] =
        suggestionHighlightKey.getState(editorState)?.decorations.find() ?? [];
      // A widget draws through its decoration's internal type.
      const dom = (
        widget as unknown as { type: { toDOM(): HTMLElement } } | undefined
      )?.type.toDOM();
      expect(
        [...(dom?.querySelectorAll("code") ?? [])].map(
          (code) => code.textContent,
        ),
      ).toEqual(codes);
      expect(dom?.querySelectorAll("br")).toHaveLength(breaks);
    },
  );

  it("makes structural indentation visible in a zero-width widget", () => {
    const source = "\tParagraph";
    const editorState = setSpecs(state(), [
      {
        suggestionId: "context-indent",
        kind: "insert",
        from: 1,
        to: 1,
        insertedText: "\t",
        insertedPresentation: { source, from: 0, to: 1 },
      },
    ]);
    const widget = suggestionHighlightKey
      .getState(editorState)!
      .decorations.find()[0] as any;
    expect(widget.type.toDOM().textContent).toBe("⇥");
  });

  it("uses text geometry and an I-beam for every suggestion presentation", () => {
    const css = readFileSync(resolve(process.cwd(), "app/global.css"), {
      encoding: "utf8",
    });
    expect(css).toMatch(
      /\.content-editor \.suggestion-proposed-text,[\s\S]*?\.content-editor \.suggestion-deleted-text\s*\{[^}]*cursor: text;/,
    );
    expect(css).toMatch(
      /\.content-editor \.suggestion-inline-widget\[data-suggestion-widget\]\s*\{[^}]*margin: 0;[^}]*padding: 0;[^}]*font: inherit;[^}]*letter-spacing: inherit;[^}]*line-height: inherit;[^}]*vertical-align: baseline;/,
    );

    const editorState = setSpecs(state(), [
      {
        suggestionId: "saved-insert",
        kind: "insert",
        from: 7,
        to: 7,
        insertedText: "added",
      },
    ]);
    const widget = suggestionHighlightKey
      .getState(editorState)!
      .decorations.find()[0] as any;
    const dom = widget.type.toDOM();
    expect(dom.tagName).toBe("SPAN");
    expect(dom.className).toContain("suggestion-proposed-text");
    expect(dom.className).toContain("suggestion-inline-widget");
    expect(dom.getAttribute("role")).toBe("button");
    expect(dom.getAttribute("tabindex")).toBe("0");
  });

  it("renders deletion, replacement, insertion, block, and mark decorations without document marks", () => {
    const editorState = setSpecs(
      state(),
      [
        { suggestionId: "delete", kind: "delete", from: 1, to: 7 },
        {
          suggestionId: "replace",
          kind: "replace",
          from: 8,
          to: 13,
          insertedText: "new",
        },
        {
          suggestionId: "insert",
          kind: "insert",
          from: 1,
          to: 1,
          insertedText: "added",
        },
        {
          suggestionId: "block",
          kind: "add_block",
          from: 13,
          to: 13,
          insertedText: "New block",
        },
        { suggestionId: "mark", kind: "mark", from: 1, to: 7 },
      ],
      "replace",
    );
    const decorations = suggestionHighlightKey
      .getState(editorState)!
      .decorations.find();

    expect(editorState.doc.textContent).toBe("Before after");
    expect(decorations).toHaveLength(6);
    expect(
      decorations.find((deco) => deco.spec.key?.startsWith("replace:inserted:"))
        ?.from,
    ).toBe(13);
    expect(
      decorations.find((deco) => deco.spec.key?.startsWith("insert:inserted:"))
        ?.from,
    ).toBe(1);
    const deleted = decorations.find((deco) =>
      (deco as any).type.attrs?.class?.includes("suggestion-delete"),
    ) as any;
    const changed = decorations.find((deco) =>
      (deco as any).type.attrs?.class?.includes("suggestion-change"),
    ) as any;
    expect(deleted.type.attrs).toMatchObject({
      class: "suggestion-delete suggestion-deleted-text",
      "data-suggestion-id": "delete",
      role: "button",
      tabindex: "0",
    });
    expect(changed.type.attrs).toMatchObject({
      class: "suggestion-change suggestion-proposed-text",
      "data-suggestion-id": "mark",
    });
    const replacement = decorations.find((deco) =>
      deco.spec.key?.startsWith("replace:inserted:"),
    ) as any;
    expect(replacement.type.toDOM().className).toContain(
      "suggestion-highlight--active",
    );
  });

  it("lights up every piece decided together with the active one", () => {
    const editorState = setSpecs(
      state("Hello world again"),
      [
        { suggestionId: "active", kind: "delete", from: 1, to: 6 },
        {
          suggestionId: "same-unit",
          kind: "delete",
          from: 7,
          to: 12,
          inActiveUnit: true,
        },
        { suggestionId: "other", kind: "delete", from: 13, to: 18 },
      ],
      "active",
    );
    const classes = new Map(
      (suggestionHighlightKey.getState(editorState) as any).decorations
        .find()
        .map((deco: any) => [
          deco.type.attrs["data-suggestion-id"],
          deco.type.attrs.class,
        ]),
    );
    expect(classes.get("active")).toContain("suggestion-highlight--active");
    expect(classes.get("same-unit")).toContain("suggestion-highlight--active");
    expect(classes.get("other")).not.toContain("suggestion-highlight--active");
  });

  it("maps persisted ranges across document transactions and preserves stable ids", () => {
    let editorState = setSpecs(state("Hello world"), [
      { suggestionId: "stable", kind: "delete", from: 7, to: 12 },
      {
        suggestionId: "insert",
        kind: "insert",
        from: 6,
        to: 6,
        insertedText: "brave ",
      },
    ]);
    editorState = editorState.apply(editorState.tr.insertText("big ", 1));
    const highlight = suggestionHighlightKey.getState(editorState)!;

    expect(highlight.specs).toEqual([
      { suggestionId: "stable", kind: "delete", from: 11, to: 16 },
      {
        suggestionId: "insert",
        kind: "insert",
        from: 10,
        to: 10,
        insertedText: "brave ",
      },
    ]);
  });

  it("clamps invalid ranges and keeps widget proposal text DOM-safe", () => {
    const editorState = setSpecs(state("Safe"), [
      { suggestionId: "bad", kind: "delete", from: -10, to: 99 },
      {
        suggestionId: "safe",
        kind: "insert",
        from: 999,
        to: 999,
        insertedText: "<img src=x>",
      },
    ]);
    const decorations = suggestionHighlightKey
      .getState(editorState)!
      .decorations.find();
    const widget = decorations.find((deco) =>
      deco.spec.key?.startsWith("safe:inserted:"),
    )!;
    const dom = (widget as any).type.toDOM();

    expect(
      decorations.find(
        (deco) => (deco as any).type.attrs?.["data-suggestion-id"] === "bad",
      )?.from,
    ).toBe(0);
    expect(widget.from).toBe(editorState.doc.content.size);
    expect(dom.textContent).toBe("<img src=x>");
    expect(dom.querySelector("img")).toBeNull();
    expect(dom.getAttribute("data-suggestion-id")).toBe("safe");
  });

  it("renders inserted and deleted NFM with the same safe formatting as the sidebar", () => {
    const css = readFileSync(resolve(process.cwd(), "app/global.css"), {
      encoding: "utf8",
    });
    const marked =
      '**Bold** *Italic* ~~Strike~~ `Code` <span underline="true">Underline</span> [Link](https://example.test)';
    const editorState = setSpecs(state("Keep"), [
      {
        suggestionId: "marked-insert",
        kind: "insert",
        from: 1,
        to: 1,
        insertedText: marked,
      },
      {
        suggestionId: "marked-delete",
        kind: "delete",
        from: 1,
        to: 1,
        deletedText: marked,
      },
    ]);
    const decorations = suggestionHighlightKey
      .getState(editorState)!
      .decorations.find();
    const inserted = (
      decorations.find((decoration) =>
        decoration.spec.key?.startsWith("marked-insert:inserted:"),
      ) as any
    ).type.toDOM() as HTMLElement;
    const deleted = (
      decorations.find((decoration) =>
        String(decoration.spec.key).includes("marked-delete"),
      ) as any
    ).type.toDOM() as HTMLElement;

    expect(inserted.textContent).toBe(
      "Bold Italic Strike Code Underline Link (https://example.test)",
    );
    expect(deleted.textContent).toBe("Bold Italic Strike Code Underline Link");
    for (const widget of [inserted, deleted]) {
      expect(widget.querySelector("strong")?.textContent).toBe("Bold");
      expect(widget.querySelector("em")?.textContent).toBe("Italic");
      expect(widget.querySelector("s")?.textContent).toBe("Strike");
      expect(widget.querySelector("code")?.textContent).toBe("Code");
      expect(widget.querySelector("u")?.textContent).toBe("Underline");
      expect(widget.querySelector("a")).toBeNull();
      expect(widget.innerHTML).not.toContain("**");
    }
    expect(inserted.className).toContain("suggestion-proposed-text");
    expect(deleted.className).toContain("suggestion-deleted-text");
    expect(css).toMatch(
      /\.content-editor \.suggestion-inline-widget\[data-suggestion-widget\] code\s*\{[^}]*color: inherit;/,
    );
  });

  it.each([
    ["# heading", "# heading"],
    ["> quote", "> quote"],
    ["- one\n- two", "- one↵- two"],
    ["- [ ] task", "- [ ] task"],
    ["```ts\nconst x = 1;\n```", "```ts↵const x = 1;↵```"],
  ])(
    "preserves block-leading fragment %j in insertion and deletion widgets",
    (content, expected) => {
      const editorState = setSpecs(state("Keep"), [
        {
          suggestionId: "literal-insert",
          kind: "insert",
          from: 1,
          to: 1,
          insertedText: content,
        },
        {
          suggestionId: "literal-delete",
          kind: "delete",
          from: 1,
          to: 1,
          deletedText: content,
        },
      ]);
      const decorations = suggestionHighlightKey
        .getState(editorState)!
        .decorations.find();
      const inserted = (
        decorations.find((decoration) =>
          decoration.spec.key?.startsWith("literal-insert:inserted:"),
        ) as any
      ).type.toDOM() as HTMLElement;
      const deleted = (
        decorations.find((decoration) =>
          String(decoration.spec.key).includes("literal-delete"),
        ) as any
      ).type.toDOM() as HTMLElement;

      expect(inserted.textContent).toBe(expected);
      expect(deleted.textContent).toBe(expected);
    },
  );

  it("keeps widget formatting independent from adjacent document marks", () => {
    const nativeMarks = [
      schema.marks.strong.create(),
      schema.marks.emphasis.create(),
      schema.marks.underline.create(),
      schema.marks.strike.create(),
    ];
    let editorState = EditorState.create({
      doc: schema.node("doc", null, [
        schema.node("paragraph", null, [
          schema.text("Before "),
          schema.text("Changed", nativeMarks),
        ]),
      ]),
      plugins: [createSuggestionHighlightPlugin()],
    });
    editorState = setSpecs(editorState, [
      {
        suggestionId: "marked-insert",
        kind: "insert",
        from: 8,
        to: 8,
        insertedText: "*Inserted*",
      },
      {
        suggestionId: "marked-delete",
        kind: "delete",
        from: 8,
        to: 8,
        deletedText: "**Deleted**",
      },
    ]);
    const mount = document.createElement("div");
    const view = new EditorView(mount, { state: editorState });
    const inserted = mount.querySelector<HTMLElement>(
      '[data-suggestion-id="marked-insert"][data-suggestion-widget]',
    )!;
    const deleted = mount.querySelector<HTMLElement>(
      '[data-suggestion-id="marked-delete"][data-suggestion-widget]',
    )!;

    for (const widget of [inserted, deleted]) {
      expect(widget.closest("strong, em, u, s")).toBeNull();
    }
    expect(inserted.querySelector("em")?.textContent).toBe("Inserted");
    expect(deleted.querySelector("strong")?.textContent).toBe("Deleted");
    expect(mount.querySelector("strong em u s")?.textContent).toBe("Changed");

    view.destroy();
  });

  it("renders draft deletion ghosts as non-focusable editable boundaries", () => {
    const editorState = setSpecs(state("Keep this"), [
      {
        suggestionId: "draft-delete",
        kind: "delete",
        from: 5,
        to: 5,
        deletedText: "removed",
        editableBoundary: true,
      },
    ]);
    const decoration = suggestionHighlightKey
      .getState(editorState)!
      .decorations.find()[0] as any;
    const dom = decoration.type.toDOM();

    expect(dom.className).toContain("suggestion-delete-widget");
    expect(dom.textContent).toBe("removed");
    expect(dom.getAttribute("data-suggestion-id")).toBe("draft-delete");
    expect(dom.tagName).toBe("SPAN");
    expect(dom.hasAttribute("tabindex")).toBe(false);
    expect(dom.getAttribute("data-suggestion-edit-boundary")).toBe("true");
    expect(dom.getAttribute("data-suggestion-position")).toBe("5");
    expect(dom.className).toContain("suggestion-deleted-text");
    expect(dom.className).toContain("suggestion-inline-widget");
  });

  it("redraws a saved replacement's widget when suggesting starts, stops, or it becomes active", () => {
    const replacement = (editableBoundary: boolean) => [
      {
        suggestionId: "saved-replace",
        kind: "replace" as const,
        from: 1,
        to: 6,
        insertedText: "Omega",
        editableBoundary,
      },
    ];
    const mount = document.createElement("div");
    const view = new EditorView(mount, {
      state: setSpecs(state("Alpha one."), replacement(false)),
    });
    const widget = () =>
      mount.querySelector<HTMLElement>(
        '[data-suggestion-id="saved-replace"][data-suggestion-widget]',
      )!;
    expect(widget().getAttribute("tabindex")).toBe("0");

    view.updateState(setSpecs(view.state, replacement(true)));
    expect(widget().hasAttribute("tabindex")).toBe(false);
    expect(widget().getAttribute("data-suggestion-edit-boundary")).toBe("true");
    // The new text sits after the text it replaces, and so does the caret.
    expect(widget().getAttribute("data-suggestion-position")).toBe("6");

    view.updateState(setSpecs(view.state, replacement(false), "saved-replace"));
    expect(widget().hasAttribute("data-suggestion-edit-boundary")).toBe(false);
    expect(widget().getAttribute("role")).toBe("button");
    expect(widget().className).toContain("suggestion-highlight--active");

    view.destroy();
  });

  it("marks saved and draft deletions active without changing their text", () => {
    const savedState = setSpecs(
      state("Keep this"),
      [
        {
          suggestionId: "saved-delete",
          kind: "delete",
          from: 1,
          to: 5,
        },
      ],
      "saved-delete",
    );
    const draftState = setSpecs(
      state("Keep this"),
      [
        {
          suggestionId: "draft-delete",
          kind: "delete",
          from: 5,
          to: 5,
          deletedText: "removed",
        },
      ],
      "draft-delete",
    );
    const saved = suggestionHighlightKey
      .getState(savedState)!
      .decorations.find()[0] as any;
    const draft = suggestionHighlightKey
      .getState(draftState)!
      .decorations.find();

    expect(saved.type.attrs.class).toBe(
      "suggestion-delete suggestion-deleted-text suggestion-highlight--active",
    );
    expect((draft[0] as any).type.toDOM().className).toContain(
      "suggestion-delete-widget",
    );
    expect((draft[0] as any).type.toDOM().className).toContain(
      "suggestion-highlight--active",
    );
    expect((draft[0] as any).type.toDOM().textContent).toBe("removed");
  });

  it("keeps draft deletion widgets while typing without modifying document or selection", () => {
    const editorState = setSpecs(state("Keep this"), [
      {
        suggestionId: "draft-delete",
        kind: "delete",
        from: 5,
        to: 5,
        deletedText: "removed",
      },
    ]);
    const transaction = editorState.tr.insertText("!", 2);
    const next = editorState.apply(transaction);
    const decorations = suggestionHighlightKey
      .getState(next)!
      .decorations.find();
    expect(decorations).toHaveLength(1);
    expect(decorations[0]!.from).toBe(6);
    expect(next.doc.textContent).toBe("K!eep this");
    expect(next.selection.eq(transaction.selection)).toBe(true);
  });

  it("updates the visible deleted text for successive edits in the same draft", () => {
    const spec: SuggestionHighlightSpec = {
      suggestionId: "draft-0",
      kind: "delete",
      from: 1,
      to: 1,
      deletedText: "A",
    };
    const view = new EditorView(document.createElement("div"), {
      state: setSpecs(state("remaining"), [spec]),
    });
    try {
      expect(
        view.dom.querySelector(".suggestion-delete-widget")?.textContent,
      ).toBe("A");
      view.updateState(
        setSpecs(view.state, [{ ...spec, deletedText: "Alpha" }]),
      );
      expect(
        view.dom.querySelector(".suggestion-delete-widget")?.textContent,
      ).toBe("Alpha");
      expect(view.state.doc.textContent).toBe("remaining");
    } finally {
      view.destroy();
    }
  });
});

describe("settling suggestions", () => {
  const settling: SuggestionHighlightSpec = {
    suggestionId: "accepted",
    kind: "replace",
    from: 1,
    to: 7,
    insertedText: "Later",
    settling: true,
  };

  it("keeps local edits out of the words an accepted suggestion is replacing", () => {
    const base = setSpecs(state(), [settling]);
    const type = (at: number, text: string) =>
      base.applyTransaction(base.tr.insertText(text, at)).state.doc.textContent;
    expect(type(3, "x")).toBe("Before after");
    expect(type(13, "!")).toBe("Before after!");
    const erase = (from: number, to: number) =>
      base.applyTransaction(base.tr.delete(from, to)).state.doc.textContent;
    expect(erase(6, 8)).toBe("Before after");
  });

  it("holds a letter that would join the words an accepted suggestion is replacing", () => {
    const base = setSpecs(state(), [settling]);
    const type = (at: number, text: string) =>
      base.applyTransaction(base.tr.insertText(text, at)).state.doc.textContent;
    expect(type(1, "x")).toBe("Before after");
    expect(type(7, "x")).toBe("Before after");
    expect(
      base.applyTransaction(base.tr.delete(7, 8)).state.doc.textContent,
    ).toBe("Before after");
    expect(type(7, ",")).toBe("Before, after");
  });

  it("keeps typing right beside the words an accepted suggestion is replacing", () => {
    const base = setSpecs(state(), [settling]);
    const type = (at: number, text: string) =>
      base.applyTransaction(base.tr.insertText(text, at)).state.doc.textContent;
    expect(type(7, " really")).toBe("Before really after");
    expect(type(1, "So ")).toBe("So Before after");
    const typed = base.applyTransaction(base.tr.insertText(" really", 7));
    expect(
      typed.state.applyTransaction(typed.state.tr.insertText("!", 8)).state.doc
        .textContent,
    ).toBe("Before !really after");
  });

  it("lets live sync replace those words, and leaves pending suggestions editable", () => {
    const base = setSpecs(state(), [settling]);
    expect(
      base.applyTransaction(fromLiveSync(base.tr.insertText("Later", 1, 7)))
        .state.doc.textContent,
    ).toBe("Later after");
    const pending = setSpecs(state(), [{ ...settling, settling: false }]);
    expect(
      pending.applyTransaction(pending.tr.insertText("x", 3)).state.doc
        .textContent,
    ).toBe("Bexfore after");
  });

  it("holds the words of an accepted suggestion still drawn as a suggestion", () => {
    const frozen = setSpecs(state(), [
      { ...settling, settling: false, frozen: true },
    ]);
    expect(
      frozen.applyTransaction(frozen.tr.insertText("x", 3)).state.doc
        .textContent,
    ).toBe("Before after");
  });

  it("keeps the comment highlight of the words it replaces on the new words", () => {
    const view = new EditorView(document.createElement("div"), {
      state: EditorState.create({
        doc: doc("Before after"),
        plugins: [
          createCommentHighlightPlugin(),
          createSuggestionHighlightPlugin(),
        ],
      }),
    });
    try {
      setCommentHighlights(view, {
        specs: [{ threadId: "thread", from: 1, to: 13 }],
        activeId: "thread",
      });
      view.dispatch(
        view.state.tr.setMeta(suggestionHighlightKey, {
          specs: [settling],
          activeId: null,
        }),
      );
      const highlight = view.dom.querySelector(
        ".suggestion-settling-text .comment-highlight",
      );
      expect(highlight?.textContent).toBe("Later");
      expect(highlight?.className).toBe(
        "comment-highlight comment-highlight--active",
      );
      expect(highlight?.getAttribute("data-comment-thread")).toBe("thread");

      setCommentHighlights(view, { activeId: null, hoveredId: "thread" });
      expect(
        view.dom.querySelector(".suggestion-settling-text .comment-highlight")
          ?.className,
      ).toBe("comment-highlight comment-highlight--hovered");
    } finally {
      view.destroy();
    }
  });

  it("draws the open card's thread when several highlight the words it replaces", () => {
    const view = new EditorView(document.createElement("div"), {
      state: EditorState.create({
        doc: doc("Before after"),
        plugins: [
          createCommentHighlightPlugin(),
          createSuggestionHighlightPlugin(),
        ],
      }),
    });
    try {
      setCommentHighlights(view, {
        specs: [
          { threadId: "first", from: 1, to: 7 },
          { threadId: "second", from: 1, to: 7 },
        ],
        activeId: "second",
      });
      view.dispatch(
        view.state.tr.setMeta(suggestionHighlightKey, {
          specs: [settling],
          activeId: null,
        }),
      );
      const highlight = view.dom.querySelector(
        ".suggestion-settling-text .comment-highlight",
      );
      expect(highlight?.getAttribute("data-comment-thread")).toBe("second");
      expect(highlight?.getAttribute("data-comment-threads")).toBe(
        "first second",
      );
      expect(highlight?.className).toBe(
        "comment-highlight comment-highlight--overlap comment-highlight--active",
      );
    } finally {
      view.destroy();
    }
  });

  it("holds undo and redo while a decision saves", () => {
    expect(suggestionDecisionHoldsHistory(state())).toBe(false);
    expect(
      suggestionDecisionHoldsHistory(
        setSpecs(state(), [{ ...settling, settling: false }]),
      ),
    ).toBe(false);
    expect(suggestionDecisionHoldsHistory(setSpecs(state(), [settling]))).toBe(
      true,
    );
    expect(
      suggestionDecisionHoldsHistory(
        setSpecs(state(), [{ ...settling, settling: false, frozen: true }]),
      ),
    ).toBe(true);
  });
});

describe("drafts while the author types", () => {
  // "The lazy dog." with "lazy" replaced by a draft "s": the Page has drawn
  // the draft, and the author keeps typing before it redraws.
  const replacement: SuggestionHighlightSpec = {
    suggestionId: "draft-1",
    kind: "mark",
    from: 5,
    to: 6,
    deletedText: "lazy",
    editableBoundary: true,
    editableText: true,
    draft: true,
  };

  function drafting(
    text: string,
    specs: SuggestionHighlightSpec[],
  ): EditorState {
    const editorState = state(text);
    return editorState.apply(
      editorState.tr.setMeta(suggestionHighlightKey, {
        specs,
        activeId: null,
        drafting: true,
      }),
    );
  }

  function specsOf(editorState: EditorState): SuggestionHighlightSpec[] {
    return suggestionHighlightKey.getState(editorState)!.specs;
  }

  function struckText(editorState: EditorState): string[] {
    const view = new EditorView(document.createElement("div"), {
      state: editorState,
    });
    try {
      return Array.from(
        view.dom.querySelectorAll(".suggestion-delete-widget"),
        (widget) => widget.textContent ?? "",
      );
    } finally {
      view.destroy();
    }
  }

  it("keeps the struck-out word and grows the draft over each letter typed", () => {
    let editorState = drafting("The s dog.", [replacement]);
    for (const letter of "leepy") {
      editorState = editorState.apply(
        editorState.tr.insertText(letter, editorState.doc.content.size - 6),
      );
      expect(struckText(editorState)).toEqual(["lazy"]);
    }
    expect(editorState.doc.textContent).toBe("The sleepy dog.");
    expect(specsOf(editorState)).toMatchObject([
      { suggestionId: "draft-1", from: 5, to: 11, deletedText: "lazy" },
    ]);
  });

  it("keeps the struck-out word when every typed letter is removed", () => {
    const editorState = drafting("The s dog.", [replacement]);
    const next = editorState.apply(editorState.tr.delete(5, 6));
    expect(next.doc.textContent).toBe("The  dog.");
    expect(struckText(next)).toEqual(["lazy"]);
  });

  it("strikes out a word typed over at once, before the Page draws the draft", () => {
    const editorState = drafting("The lazy dog.", []);
    const next = editorState.apply(editorState.tr.insertText("s", 5, 9));
    expect(next.doc.textContent).toBe("The s dog.");
    expect(struckText(next)).toEqual(["lazy"]);
    const [typed] = specsOf(next);
    expect(isProvisionalDraftSpec(typed!)).toBe(true);
    expect(typed).toMatchObject({ kind: "mark", from: 5, to: 6 });
  });

  it("joins letters deleted beside a draft to its struck-out text", () => {
    const deletion: SuggestionHighlightSpec = {
      suggestionId: "draft-2",
      kind: "delete",
      from: 4,
      to: 4,
      deletedText: "dy",
      editableBoundary: true,
      draft: true,
    };
    let editorState = drafting("lazog.", [deletion]);
    editorState = editorState.apply(editorState.tr.delete(3, 4));
    editorState = editorState.apply(editorState.tr.delete(2, 3));
    expect(editorState.doc.textContent).toBe("log.");
    expect(struckText(editorState)).toEqual(["azdy"]);
    expect(specsOf(editorState)).toHaveLength(1);
  });

  it.each([
    { label: "more line breaks", insert: "\n", at: 3, to: 3, lineBreak: true },
    { label: "text after it", insert: "x", at: 3, to: 3, lineBreak: false },
    { label: "text over it", insert: "x", at: 2, to: 3, lineBreak: false },
  ])(
    "shows a draft line break's arrow only while it holds no ink: $label",
    ({ insert, at, to, lineBreak }) => {
      const editorState = drafting("a\nb", [
        {
          suggestionId: "draft-4",
          kind: "mark",
          from: 2,
          to: 3,
          editableText: true,
          draft: true,
          lineBreak: true,
        },
      ]);
      const next = editorState.apply(editorState.tr.insertText(insert, at, to));
      expect(specsOf(next)).toMatchObject([{ lineBreak }]);
    },
  );

  it("turns a draft deletion into a replacement when the author types there", () => {
    const deletion: SuggestionHighlightSpec = {
      suggestionId: "draft-3",
      kind: "delete",
      from: 5,
      to: 5,
      deletedText: "lazy",
      editableBoundary: true,
      draft: true,
    };
    const editorState = drafting("The  dog.", [deletion]);
    const next = editorState.apply(editorState.tr.insertText("s", 5));
    expect(specsOf(next)).toMatchObject([
      { kind: "mark", from: 5, to: 6, deletedText: "lazy", editableText: true },
    ]);
    expect(struckText(next)).toEqual(["lazy"]);
  });

  it("leaves undo, live sync and loads to the Page's next redraw", () => {
    const editorState = drafting("The lazy dog.", []);
    const undo = editorState.tr.insertText("s", 5, 9).setMeta("history$", {});
    const sync = fromLiveSync(editorState.tr.insertText("s", 5, 9));
    const load = editorState.tr
      .insertText("s", 5, 9)
      .setMeta("addToHistory", false);
    for (const transaction of [undo, sync, load])
      expect(specsOf(editorState.apply(transaction))).toEqual([]);
  });

  it("leaves a draft to the Page's redraw when live sync redraws the whole Page", () => {
    const editorState = drafting("The s dog.", [replacement]);
    // Live sync replaces the whole Page, as y-tiptap does for a peer's edit.
    const next = editorState.apply(
      fromLiveSync(
        editorState.tr.replaceWith(
          0,
          editorState.doc.content.size,
          doc("The s dog!").content,
        ),
      ),
    );
    expect(specsOf(next)).toEqual([]);
    expect(struckText(next)).toEqual([]);
  });

  it("keeps the struck-out word in place when undo removes the typed letters", () => {
    const editorState = drafting("The s dog.", [replacement]);
    const next = editorState.apply(
      editorState.tr.delete(5, 6).setMeta("history$", {}),
    );
    expect(specsOf(next)).toMatchObject([
      { suggestionId: "draft-1", from: 5, to: 5, deletedText: "lazy" },
    ]);
    expect(struckText(next)).toEqual(["lazy"]);
  });

  it("draws nothing new for typing when the author isn't suggesting", () => {
    const editorState = state("The lazy dog.");
    const next = editorState.apply(editorState.tr.insertText("s", 5, 9));
    expect(specsOf(next)).toEqual([]);
  });
});
