// @vitest-environment happy-dom

import type { ResourceSuggestion } from "@agent-native/core/review";
import { nfmToDoc } from "@shared/nfm";
import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import {
  documentEditorSuggestionPresentations,
  reopenedSuggestionPresentations,
  reopenedSuggestionsAtUndoStart,
  reopenedSuggestionsAwaitingHighlight,
  suggestionsAsAcceptedUntilDrawn,
  suggestionsWithPieceReopening,
} from "./DocumentEditor";
import { markdownSuggestionOperation } from "./suggestions/markdown-operation";
import {
  createVisualEditorExtensions,
  suggestionHighlightSpec,
} from "./VisualEditor";
import type { VisualEditorSuggestion } from "./VisualEditor";

function defined<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("Missing value");
  return value;
}

const suggestedOn = "Volunteers meet every Thursday evening.\n\nBring gloves.";
const acceptedWithLaterTyping =
  "Volunteers meet every Friday evening.\n\nBring gloves. Bring a hat.";
const restoredByUndo =
  "Volunteers meet every Thursday evening.\n\nBring gloves. Bring a hat.";
const editedSinceByOthers =
  "Volunteers meet every Sunday evening.\n\nBring gloves. Bring a hat.";

const reopened = {
  id: "reopened",
  status: "pending",
  revision: 3,
  baseRevision: "revision",
  operations: [
    defined(
      markdownSuggestionOperation(
        suggestedOn,
        suggestedOn.replace("Thursday", "Friday"),
      ),
    ),
  ],
} as ResourceSuggestion;

const reopenedOnAcceptedPage = {
  ids: ["reopened"],
  pageWhenUndoFinished: acceptedWithLaterTyping,
};

const gloves = {
  id: "gloves",
  status: "pending",
  revision: 2,
  baseRevision: "revision",
  operations: [
    defined(
      markdownSuggestionOperation(
        suggestedOn,
        suggestedOn.replace("gloves", "boots"),
      ),
    ),
  ],
} as ResourceSuggestion;
const bothAccepted =
  "Volunteers meet every Friday evening.\n\nBring boots. Bring a hat.";
const onlyGlovesBack =
  "Volunteers meet every Friday evening.\n\nBring gloves. Bring a hat.";

function presentationsOn(page: string, suggestions: ResourceSuggestion[]) {
  return documentEditorSuggestionPresentations({
    savedSuggestions: suggestions,
    drafts: [],
    currentMarkdown: page,
    editingSuggestionId: null,
    pendingSuggestionId: null,
    transitions: new Map(),
  });
}

function editorOn(page: string) {
  return new Editor({
    extensions: createVisualEditorExtensions(),
    content: nfmToDoc(page),
  });
}

function highlightedText(
  editor: Editor,
  presentations: VisualEditorSuggestion[],
) {
  return presentations.map((presentation) => {
    const spec = suggestionHighlightSpec(editor.state.doc, presentation);
    return spec ? editor.state.doc.textBetween(spec.from, spec.to) : null;
  });
}

describe("a suggestion Ctrl+Z reopened", () => {
  it("is drawn on the restored words before the Page it's measured on has them", () => {
    const ordinary = presentationsOn(acceptedWithLaterTyping, [reopened]);
    expect(ordinary).toEqual([]);

    const presentations = reopenedSuggestionPresentations(
      ordinary,
      [reopened],
      reopenedOnAcceptedPage,
      acceptedWithLaterTyping,
    );
    expect(presentations.length).toBeGreaterThan(0);
    expect(
      presentations.every(
        (presentation) =>
          presentation.id === "reopened" &&
          presentation.presentation === "canonical",
      ),
    ).toBe(true);

    const restoredEditor = editorOn(restoredByUndo);
    const acceptedEditor = editorOn(acceptedWithLaterTyping);
    try {
      expect(highlightedText(restoredEditor, presentations)).toEqual(["Thurs"]);
      expect(highlightedText(acceptedEditor, presentations)).toEqual([null]);
    } finally {
      restoredEditor.destroy();
      acceptedEditor.destroy();
    }
  });

  it("is drawn as usual once the Page has the restored words", () => {
    const ordinary = presentationsOn(restoredByUndo, [reopened]);
    expect(ordinary.length).toBeGreaterThan(0);
    expect(
      reopenedSuggestionPresentations(
        ordinary,
        [reopened],
        reopenedOnAcceptedPage,
        restoredByUndo,
      ),
    ).toBe(ordinary);
  });

  it("isn't drawn from its before-text once the Page has changed", () => {
    const ordinary = presentationsOn(editedSinceByOthers, [reopened]);
    expect(ordinary).toEqual([]);
    expect(
      reopenedSuggestionPresentations(
        ordinary,
        [reopened],
        reopenedOnAcceptedPage,
        editedSinceByOthers,
      ),
    ).toBe(ordinary);
  });

  it("only draws the suggestions the last Ctrl+Z reopened", () => {
    const ordinary = presentationsOn(acceptedWithLaterTyping, [reopened]);
    expect(
      reopenedSuggestionPresentations(
        ordinary,
        [reopened],
        { ids: ["other"], pageWhenUndoFinished: acceptedWithLaterTyping },
        acceptedWithLaterTyping,
      ),
    ).toBe(ordinary);
    expect(
      reopenedSuggestionPresentations(
        ordinary,
        [reopened],
        null,
        acceptedWithLaterTyping,
      ),
    ).toBe(ordinary);
  });

  it("isn't drawn once it's decided again", () => {
    const ordinary = presentationsOn(acceptedWithLaterTyping, []);
    expect(
      reopenedSuggestionPresentations(
        ordinary,
        [{ ...reopened, status: "accepted" }],
        reopenedOnAcceptedPage,
        acceptedWithLaterTyping,
      ),
    ).toBe(ordinary);
  });

  it("keeps its card back until the editor has drawn it, while the undo runs", () => {
    const running = { ids: ["a", "b"], pageWhenUndoFinished: null };
    expect([...reopenedSuggestionsAwaitingHighlight(running, ["a"])]).toEqual([
      "b",
    ]);
    expect([...reopenedSuggestionsAwaitingHighlight(running, null)]).toEqual([
      "a",
      "b",
    ]);
    expect(
      reopenedSuggestionsAwaitingHighlight(
        { ...running, pageWhenUndoFinished: "page" },
        [],
      ).size,
    ).toBe(0);
    expect(reopenedSuggestionsAwaitingHighlight(null, []).size).toBe(0);
  });

  it("keeps a waiting card as it was before the undo, so its group keeps its shape", () => {
    const pieces: ResourceSuggestion[] = [
      { ...gloves, status: "pending" },
      { ...reopened, status: "pending" },
      { ...reopened, id: "rejected", status: "rejected" },
    ];
    expect(
      suggestionsAsAcceptedUntilDrawn(
        pieces,
        new Set(["reopened", "rejected"]),
      ).map((suggestion) => suggestion.status),
    ).toEqual(["pending", "accepted", "rejected"]);
    expect(suggestionsAsAcceptedUntilDrawn(pieces, new Set())).toBe(pieces);
  });
});

describe("a piece whose words come back before the server's answer", () => {
  const stillAccepted: ResourceSuggestion = {
    ...reopened,
    status: "accepted",
  };
  const running = { ids: ["reopened"], pageWhenUndoFinished: null };

  it("shows as pending only while its own reopen is on its way", () => {
    const others: ResourceSuggestion[] = [
      { ...gloves, status: "accepted" },
      { ...reopened, id: "rejected", status: "rejected" },
    ];
    const shown = suggestionsWithPieceReopening(
      [stillAccepted, ...others],
      "reopened",
    );
    expect(shown.map((suggestion) => suggestion.status)).toEqual([
      "pending",
      "accepted",
      "rejected",
    ]);
    const unchanged = [stillAccepted, ...others];
    expect(suggestionsWithPieceReopening(unchanged, null)).toBe(unchanged);
    expect(
      suggestionsWithPieceReopening(
        [{ ...stillAccepted, status: "rejected" }],
        "reopened",
      )[0]?.status,
    ).toBe("rejected");
  });

  it("is drawn on the restored words before the answer arrives", () => {
    expect(
      reopenedSuggestionPresentations(
        presentationsOn(acceptedWithLaterTyping, [stillAccepted]),
        [stillAccepted],
        running,
        acceptedWithLaterTyping,
      ),
    ).toEqual([]);

    const shown = suggestionsWithPieceReopening([stillAccepted], "reopened");
    const presentations = reopenedSuggestionPresentations(
      presentationsOn(acceptedWithLaterTyping, shown),
      shown,
      running,
      acceptedWithLaterTyping,
    );
    const restoredEditor = editorOn(restoredByUndo);
    const acceptedEditor = editorOn(acceptedWithLaterTyping);
    try {
      expect(highlightedText(restoredEditor, presentations)).toEqual(["Thurs"]);
      expect(highlightedText(acceptedEditor, presentations)).toEqual([null]);
    } finally {
      restoredEditor.destroy();
      acceptedEditor.destroy();
    }
  });
});

describe("a second Ctrl+Z before the Page catches up", () => {
  it("keeps drawing what the first one reopened", () => {
    const afterFirst = reopenedSuggestionsAtUndoStart(
      reopenedOnAcceptedPage,
      acceptedWithLaterTyping,
    );
    expect(afterFirst).toEqual({
      ids: ["reopened"],
      pageWhenUndoFinished: null,
    });
    const ordinary = presentationsOn(acceptedWithLaterTyping, [reopened]);
    const drawn = reopenedSuggestionPresentations(
      ordinary,
      [reopened],
      afterFirst,
      acceptedWithLaterTyping,
    );
    expect(drawn.map((presentation) => presentation.id)).toContain("reopened");
  });

  it("starts empty once the Page has moved on, or with nothing before", () => {
    expect(
      reopenedSuggestionsAtUndoStart(reopenedOnAcceptedPage, restoredByUndo),
    ).toEqual({ ids: [], pageWhenUndoFinished: null });
    expect(
      reopenedSuggestionsAtUndoStart(
        { ids: ["reopened"], pageWhenUndoFinished: null },
        acceptedWithLaterTyping,
      ),
    ).toEqual({ ids: [], pageWhenUndoFinished: null });
    expect(
      reopenedSuggestionsAtUndoStart(null, acceptedWithLaterTyping),
    ).toEqual({ ids: [], pageWhenUndoFinished: null });
  });
});

describe("an Accept all Ctrl+Z reopens piece by piece", () => {
  it("draws each piece as soon as it's reopened, before the Page changes", () => {
    const ordinary = presentationsOn(bothAccepted, [gloves]);
    expect(ordinary).toEqual([]);
    const drawn = reopenedSuggestionPresentations(
      ordinary,
      [gloves],
      { ids: ["gloves"], pageWhenUndoFinished: null },
      bothAccepted,
    );
    expect(drawn.length).toBeGreaterThan(0);
    expect(drawn.every((presentation) => presentation.id === "gloves")).toBe(
      true,
    );
  });

  it("keeps drawing every piece when the Page refreshes partway through", () => {
    const suggestions = [reopened, gloves];
    const ordinary = presentationsOn(onlyGlovesBack, suggestions);
    const running = {
      ids: ["gloves", "reopened"],
      pageWhenUndoFinished: null,
    };
    for (const reopenedPieces of [
      running,
      { ...running, pageWhenUndoFinished: onlyGlovesBack },
    ]) {
      const drawn = reopenedSuggestionPresentations(
        ordinary,
        suggestions,
        reopenedPieces,
        onlyGlovesBack,
      );
      expect(new Set(drawn.map((presentation) => presentation.id))).toEqual(
        new Set(["gloves", "reopened"]),
      );
      expect(drawn.slice(0, ordinary.length)).toEqual(ordinary);
      const placed = new Set(ordinary.map((presentation) => presentation.id));
      expect(
        drawn
          .slice(ordinary.length)
          .some((presentation) => placed.has(presentation.id)),
      ).toBe(false);
    }
    expect(
      reopenedSuggestionPresentations(
        ordinary,
        suggestions,
        { ...running, pageWhenUndoFinished: bothAccepted },
        onlyGlovesBack,
      ),
    ).toBe(ordinary);
  });
});
