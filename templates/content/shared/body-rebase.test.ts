import { describe, expect, it } from "vitest";

import { mergeBody } from "../actions/_github-merge.js";
import {
  createSuggestionDraftSession,
  suggestionDraftOperations,
  suggestionOperationKey,
  type SuggestionPersistenceEntry,
} from "../app/components/editor/suggestions/draft-session.js";
import { carryOwnSuggestions } from "../app/components/editor/suggestions/follow-page.js";
import {
  rebaseBodyEdit,
  revertBodyEdit,
  type BodyTextRange,
} from "./body-rebase.js";
import { canonicalizeNfm } from "./nfm.js";

function itemAt<T>(items: ArrayLike<T>, index: number): T | undefined {
  return index >= 0 && index < items.length ? items[index] : undefined;
}

function makeRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("rebaseBodyEdit", () => {
  it("applies an edit to a block nobody else changed, keeping theirs", () => {
    expect(
      rebaseBodyEdit(
        "One\nTwo\nThree",
        "One A\nTwo\nThree",
        "One\nTwo\nThree B",
      ),
    ).toBe("One A\nTwo\nThree B");
  });

  it("places an edit by its block when another writer added blocks before it", () => {
    expect(rebaseBodyEdit("One\nTwo", "One\nTwo B", "Zero\nOne\nTwo")).toBe(
      "Zero\nOne\nTwo B",
    );
  });

  it("refuses an edit to a block another writer changed", () => {
    expect(rebaseBodyEdit("One\nTwo", "One A\nTwo", "One B\nTwo")).toBeNull();
  });

  it("refuses an edit whose text another writer moved to another block", () => {
    expect(
      rebaseBodyEdit(
        "Alice: approved\nBob: pending",
        "Alice: revoked\nBob: pending",
        "Alice: denied\nBob: approved",
      ),
    ).toBeNull();
  });

  it("refuses an edit to a block that reads the same as another", () => {
    expect(
      rebaseBodyEdit(
        "Same\nMiddle\nSame",
        "Changed\nMiddle\nSame",
        "Same\nMiddle\nSame\nEnd",
      ),
    ).toBeNull();
    // Moving A after the second D, or that D before the first, reads alike,
    // and the two put the edit's B in different places.
    expect(rebaseBodyEdit("D\nA\nD\nC", "B\nA\nD\nC", "D\nD\nA\nC")).toBeNull();
  });

  it("applies an edit to a block beside one another writer changed", () => {
    expect(rebaseBodyEdit("One\nTwo", "One A\nTwo", "One\nTwo B")).toBe(
      "One A\nTwo B",
    );
  });

  it("refuses an insertion beside a block another writer changed", () => {
    expect(
      rebaseBodyEdit("One\nTwo", "One\nNew\nTwo", "One B\nTwo"),
    ).toBeNull();
    expect(
      rebaseBodyEdit("One\nTwo", "One\nNew\nTwo", "One\nOther\nTwo"),
    ).toBeNull();
  });

  it("refuses an insertion beside blocks that read the same when another writer removed one of them", () => {
    expect(
      rebaseBodyEdit("Same\nSame\nSame", "Same\nNew\nSame\nSame", "Same\nSame"),
    ).toBeNull();
    expect(
      rebaseBodyEdit(
        "<empty-block/>\n<empty-block/>\n<empty-block/>",
        "<empty-block/>\nNew\n<empty-block/>\n<empty-block/>",
        "<empty-block/>\n<empty-block/>",
      ),
    ).toBeNull();
  });

  it("refuses an edit the diff reads as keeping a block another writer changed", () => {
    // The edit replaced Alpha and Bravo; the diff reads it as removing Alpha
    // and adding a Charlie, which could go before or after Charlie.
    expect(
      rebaseBodyEdit(
        "Alpha\nBravo\nCharlie",
        "Bravo\nCharlie\nCharlie",
        "Alpha\nBravo peer\nCharlie",
      ),
    ).toBeNull();
  });

  it("refuses an edit that moves a block another writer removed", () => {
    expect(rebaseBodyEdit("A\nB\nC", "B\nA\nC", "B\nC")).toBeNull();
  });

  it("refuses an edit that removes a block another writer moved", () => {
    expect(
      rebaseBodyEdit("A\nB\nC\nD", "A agent\nB\nD", "A\nB\nD\nC"),
    ).toBeNull();
  });

  it("refuses a change both writers made where it could slide", () => {
    // Each copied B, and a copy could sit on either side of it.
    expect(rebaseBodyEdit("A\nB\nC", "A\nB\nB\nC", "A\nB\nB\nC")).toBeNull();
  });

  it("takes a change both writers made once", () => {
    expect(rebaseBodyEdit("One\nTwo", "One A\nTwo", "One A\nTwo")).toBe(
      "One A\nTwo",
    );
  });

  it("leaves the current body alone for an edit that changes no block", () => {
    expect(rebaseBodyEdit("One\n\nTwo", "One\nTwo", "One\nTwo B")).toBe(
      "One\nTwo B",
    );
  });

  describe("with the ranges of base the edit replaced", () => {
    const base = "Alpha\nBravo\nCharlie\nDelta\nEcho";
    // Replacing "Alpha\nBravo\nCharlie" with "Bravo\nCharlie\nNew", which
    // the diff reads as keeping Bravo and Charlie.
    const candidate = "Bravo\nCharlie\nNew\nDelta\nEcho";
    const replaced = [{ start: 0, end: "Alpha\nBravo\nCharlie".length }];

    it("refuses an edit whose replaced text another writer changed, though the diff reads it as kept", () => {
      const current = "Alpha\nBravo peer\nCharlie\nDelta\nEcho";
      expect(rebaseBodyEdit(base, candidate, current, replaced)).toBeNull();
      expect(rebaseBodyEdit(base, candidate, current)).toBe(
        "Bravo peer\nCharlie\nNew\nDelta\nEcho",
      );
    });

    it("applies an edit when another writer changed a block outside its replaced text", () => {
      expect(
        rebaseBodyEdit(
          base,
          candidate,
          "Alpha\nBravo\nCharlie\nDelta\nEcho peer",
          replaced,
        ),
      ).toBe("Bravo\nCharlie\nNew\nDelta\nEcho peer");
    });

    it("applies an edit whose replaced text takes a closing code fence when another writer changed a block after it", () => {
      const fenced = "```js\nold\n```\nTail\nEnd";
      const edited = "```js\nnew\n```\nTail\nEnd";
      // Replacing "old\n```" with "new\n```".
      const range = [
        { start: fenced.indexOf("old"), end: fenced.indexOf("\nTail") },
      ];

      expect(
        rebaseBodyEdit(
          fenced,
          edited,
          "```js\nold\n```\nTail\nEnd peer",
          range,
        ),
      ).toBe("```js\nnew\n```\nTail\nEnd peer");
      expect(
        rebaseBodyEdit(
          fenced,
          edited,
          "```js\nold peer\n```\nTail\nEnd",
          range,
        ),
      ).toBeNull();
    });

    it("refuses an edit whose replaced text takes a callout's closing tag when another writer changed the callout", () => {
      const base = "<callout>\n\tSaved\n</callout>\nTail";
      // Replacing "Saved\n</callout>\nTail", which the diff reads as keeping
      // the callout.
      const candidate = "<callout>\n\tSaved\n</callout>\nTail two";
      const current = "<callout>\n\tSaved peer\n</callout>\nTail";
      const range = [{ start: base.indexOf("Saved"), end: base.length }];

      expect(rebaseBodyEdit(base, candidate, current, range)).toBeNull();
      expect(rebaseBodyEdit(base, candidate, current)).not.toBeNull();
    });
  });

  it("adds a new block both writers added in different places twice", () => {
    expect(
      rebaseBodyEdit("A\nB\nC\nD", "A\nNew\nB\nC\nD", "A\nB\nC\nNew\nD"),
    ).toBe("A\nNew\nB\nC\nNew\nD");
    // An agent's blank paragraph while a tab presses Enter elsewhere.
    expect(
      rebaseBodyEdit(
        "A\nB\nC\nD",
        "A\n<empty-block/>\nB\nC\nD",
        "A\nB\nC\n<empty-block/>\nD",
      ),
    ).toBe("A\n<empty-block/>\nB\nC\n<empty-block/>\nD");
    expect(rebaseBodyEdit("A\nB\nC\nD", "A\nDone\nC\nD", "A\nB\nC\nDone")).toBe(
      "A\nDone\nC\nDone",
    );
  });

  describe("opt-in single titled toggle rebase", () => {
    const sf02Toggle = canonicalizeNfm(
      [
        "<details open>",
        "<summary>Plan</summary>",
        "\tAlpha paragraph edited from the first tab.",
        "\tBravo paragraph stays untouched.",
        "\tCharlie paragraph edited from the second tab.",
        "\tDelta paragraph stays untouched.",
        "</details>",
      ].join("\n"),
    );

    it("keeps GitHub merge planning and suggestion carry-forward on the default conflict path", () => {
      const candidate = sf02Toggle.replace(
        "Delta paragraph stays untouched.",
        "Delta paragraph edited by agent.",
      );
      const current = sf02Toggle.replace(
        "Alpha paragraph edited from the first tab.",
        "Alpha paragraph edited from the first tab. A1 A2",
      );
      const start = sf02Toggle.indexOf("Delta paragraph stays untouched.");

      expect(
        rebaseBodyEdit(sf02Toggle, candidate, current, [
          { start, end: start + "Delta paragraph stays untouched.".length },
        ]),
      ).toBeNull();

      expect(mergeBody(sf02Toggle, current, candidate)).toBeNull();

      const baseSession = createSuggestionDraftSession({
        id: "session-base",
        baseContent: sf02Toggle,
        baseRevision: "body:4:sha256:" + "a".repeat(64),
        startedAt: "2026-12-25T00:00:00.000Z",
      });
      const nextSession = createSuggestionDraftSession({
        id: "session-next",
        baseContent: current,
        baseRevision: "body:5:sha256:" + "b".repeat(64),
        startedAt: "2026-12-25T00:00:05.000Z",
      });
      const ops = suggestionDraftOperations(baseSession, candidate);
      const firstOp = itemAt(ops, 0);
      expect(firstOp).toBeDefined();
      const entries = new Map<string, SuggestionPersistenceEntry>();
      if (firstOp !== undefined) {
        entries.set(suggestionOperationKey(firstOp), {
          idempotencyKey: "idem-toggle-1",
          suggestion: {
            id: "sug-toggle-1",
            status: "pending",
            revision: 1,
          } as SuggestionPersistenceEntry["suggestion"],
          operation: firstOp,
        });
      }
      expect(
        carryOwnSuggestions({
          session: baseSession,
          draft: candidate,
          next: nextSession,
          entries,
          latest: () => ({ status: "pending", revision: 1 }),
        }),
      ).toBeNull();
    });

    const optIn = (
      base: string,
      candidate: string,
      current: string,
      authored: BodyTextRange[] = [],
    ) =>
      rebaseBodyEdit(base, candidate, current, authored, {
        rebaseContainers: true,
      });

    const agent = sf02Toggle.replace(
      "Delta paragraph stays untouched.",
      "Delta paragraph edited by the agent.",
    );
    const tab = sf02Toggle.replace("first tab.", "first tab. A1 A2");
    const both = agent.replace("first tab.", "first tab. A1 A2");

    it("keeps typing and the agent's edit in different paragraphs of Plan", () => {
      const start = sf02Toggle.indexOf("Delta paragraph");
      expect(
        optIn(sf02Toggle, agent, tab, [
          { start, end: start + "Delta paragraph stays untouched.".length },
        ]),
      ).toBe(both);
    });

    it("also applies a neighbouring toggle rewrite and an outside paragraph change", () => {
      const page = (plan: string, note: string, tail: string) =>
        canonicalizeNfm([plan, toggle("Appendix", note), tail].join("\n"));
      expect(
        optIn(
          page(sf02Toggle, "Note", "Tail"),
          page(agent, "Note", "New tail"),
          page(tab, "New note", "Tail"),
        ),
      ).toBe(page(both, "New note", "New tail"));
    });

    function toggle(title: string, ...lines: string[]) {
      return `<details open>\n<summary>${title}</summary>\n${indent(lines.join("\n"))}\n</details>`;
    }
    function indent(text: string) {
      return text.replace(/^/gm, "\t");
    }
    function conflict(base: string, candidate: string, current: string) {
      expect(
        optIn(
          canonicalizeNfm(base),
          canonicalizeNfm(candidate),
          canonicalizeNfm(current),
        ),
      ).toBeNull();
    }

    it("keeps row, column and nested list changes in conflict", () => {
      const table = (...rows: string[]) =>
        [
          "<table>",
          ...rows.map(
            (row) => `<tr><td>${row.split("|").join("</td><td>")}</td></tr>`,
          ),
          "</table>",
        ].join("\n");
      const rows = table("Alice|pending", "Mid|x", "Nia|y", "Bob|pending");
      const approved = rows.replace("pending", "approved");
      conflict(
        rows,
        approved,
        table("Bob|pending", "Mid|x", "Nia|y", "Alice|pending"),
      );
      conflict(rows, approved, rows.replace("Alice", "Bob"));
      conflict(
        table("Name|Owner", "|"),
        table("Name|Owner", "Mail|"),
        table("Owner|Name", "|"),
      );
      conflict(table("R1", "R2"), table("R2"), table("R1"));
      const list = "- Alice\n\t- pending\n- Bob\n\t- pending";
      conflict(
        list,
        list.replace("pending", "approved"),
        "- Bob\n\t- pending\n- Alice\n\t- pending",
      );
      const columns =
        "<columns>\n<column>\n\tName\n\tBlankName\n</column>\n<column>\n\tOwner\n\tBlankOwner\n</column>\n</columns>";
      conflict(
        columns,
        columns.replace("BlankName", "Mail"),
        columns
          .replace(/Name/g, "Temp")
          .replace(/Owner/g, "Name")
          .replace(/Temp/g, "Owner"),
      );
    });

    const callout = (name: string) =>
      `<callout>\n\t${name}\n\tpending\n</callout>`;
    it.each([
      callout("Alice"),
      "> Alice\n\tpending",
      "<columns>\n<column>\n\tAlice\n\tpending\n</column>\n<column>\n\tRight\n</column>\n</columns>",
      toggle("Notes", "Alice", "pending").replace(
        "<details open>",
        '<details markdown="1" open>',
      ),
      toggle("", "Alice", "pending"),
      toggle("   ", "Alice", "pending"),
    ])("does not transfer Alice's approval to Bob in %s", (base) => {
      conflict(
        base,
        base.replace("pending", "approved"),
        base.replace("Alice", "Bob"),
      );
    });

    it("refuses copied and swapped callouts across levels, including edited copies", () => {
      const page = (top: string, nested: string) =>
        [callout(top), "m", toggle("z", callout(nested), "k")].join("\n");
      const base = page("Alice", "Bob");
      conflict(base, base.replace("pending", "approved"), page("Bob", "Bob"));
      conflict(
        base,
        base.replace("pending", "approved"),
        page("Bob b!", "Alice a!"),
      );
      const pair = [callout("Alice"), "m", callout("Bob")].join("\n");
      conflict(
        pair,
        pair.replace("pending", "approved"),
        pair.replace("Alice", "Bob!"),
      );
    });

    it("requires unchanged attributes on both sides", () => {
      for (const changed of [
        agent.replace("Plan", "Revised"),
        agent.replace(" open", ""),
        agent.replace(" open", ' color="blue" open'),
      ]) {
        conflict(sf02Toggle, changed, tab);
        conflict(sf02Toggle, tab, changed);
      }
    });

    it("requires a unique title at every depth in each version", () => {
      const alice = toggle("Entry", "Alice", "pending");
      const bob = toggle("Entry", "Bob", "pending");
      const entries = alice + "\n" + bob;
      conflict(
        entries,
        entries.replace("pending", "approved"),
        bob + "\n" + alice,
      );
      conflict(
        entries,
        entries.replace("pending", "approved"),
        bob + "\n" + bob,
      );
      for (const copy of [
        `<callout>\n${indent(toggle("Plan", "Nested"))}\n</callout>`,
        toggle("Plan", "Other").replace(
          "<details open>",
          '<details markdown="1" open>',
        ),
      ]) {
        const suffix = "\nSpacer\n" + copy;
        conflict(sf02Toggle + suffix, agent + suffix, tab + suffix);
        conflict(sf02Toggle + "\nSpacer", agent + suffix, tab + "\nSpacer");
        conflict(sf02Toggle + "\nSpacer", agent + "\nSpacer", tab + suffix);
      }
    });

    const plan = toggle("S", "alpha words", "mid", "beta");
    const left = plan.replace("alpha words", "Alpha");
    const right = plan.replace("beta", "Beta");

    it("rejects inserted, removed and moved children even when the final length is unchanged", () => {
      for (const change of [
        toggle("S", "alpha words", "mid", "beta", "Done"),
        toggle("S", "alpha words", "mid"),
        toggle("S", "alpha words", "beta", "mid"),
      ]) {
        conflict(plan, change, left);
        conflict(plan, left, change);
      }
      conflict(toggle("S", "a", "b"), toggle("S", "a"), toggle("S", "b"));
      conflict(
        plan,
        toggle("S", "Done", "alpha words", "mid", "beta"),
        toggle("S", "alpha words", "mid", "beta", "Done"),
      );
    });

    it("never doubles a paragraph moved out twice, even with edits to both copies", () => {
      const reduced = toggle("S", "mid", "beta");
      conflict(
        plan + "\nTail",
        "alpha words\n" + reduced.replace("beta", "beta two") + "\nTail",
        reduced + "\nTail\nalpha words",
      );
      conflict(
        plan + "\np\nq\nr",
        reduced.replace("beta", "beta two") + "\np\nalpha words!\nq\nr",
        reduced + "\np\nq\nalpha words?\nr",
      );
    });

    it("conflicts on overlapping children and on shared changes elsewhere", () => {
      conflict(plan, left, plan.replace("alpha words", "Another"));
      conflict(plan, left.replace("mid", "same"), right.replace("mid", "same"));
      conflict(
        plan + "\nSpacer\nTail",
        left + "\nSpacer\nsame",
        right + "\nSpacer\nsame",
      );
      const second = toggle("Extra", "first", "second");
      conflict(
        plan + "\n" + second,
        left + "\n" + second.replace("first", "1"),
        right + "\n" + second.replace("second", "2"),
      );
    });

    it("rejects a block lost or gained both inside and outside", () => {
      const tail = "\nSpacer\nTail";
      conflict(plan + tail, right + tail + "\nbeta", left + tail);
      conflict(
        plan + tail,
        plan.replace("beta", "Tail") + "\nSpacer",
        left + tail,
      );
      conflict(plan + tail, right + tail, left + "\nSpacer\nBeta");
    });

    it("treats a nested toggle as one child", () => {
      const base = toggle(
        "Outer",
        toggle("Inner", "First", "Second"),
        "Sibling",
      );
      const edited = base.replace("First", "One");
      conflict(base, edited, base.replace("Second", "Two"));
      expect(optIn(base, edited, base.replace("Sibling", "Other"))).toBe(
        canonicalizeNfm(edited.replace("Sibling", "Other")),
      );
    });

    it("checks the authored range even when the diff keeps a paragraph", () => {
      const start = plan.indexOf("alpha words");
      expect(optIn(plan, right, left)).toBe(
        canonicalizeNfm(left.replace("beta", "Beta")),
      );
      expect(
        optIn(plan, right, left, [{ start, end: plan.indexOf("beta") + 4 }]),
      ).toBeNull();
      const page = plan + "\nTail";
      expect(
        optIn(page, right + "\nTail", left + "\nTail", [
          { start, end: page.length },
        ]),
      ).toBeNull();
    });

    it("refuses a range that collapses two later blocks in the marked page", () => {
      const tail = "\nFirst tail\nSecond tail";
      const start = plan.length + 1;
      expect(
        optIn(plan + tail, left + tail, right + tail, [
          { start, end: plan.length + tail.length },
        ]),
      ).toBeNull();
    });

    it("refuses a range that touches the stored toggle title", () => {
      const start = plan.indexOf("S</summary>");
      expect(optIn(plan, left, right, [{ start, end: start + 1 }])).toBeNull();
    });

    it.each(["**Plan**", "Plan"])(
      "counts a rich title matching %s by markup or visible text",
      (title) => {
        const rich = toggle("**Plan**", "Extra").replace(
          "<details open>",
          '<details markdown="1" open>',
        );
        const base = toggle(title, "Top", "Bottom") + "\n" + rich;
        conflict(
          base,
          base.replace("Top", "First"),
          base.replace("Bottom", "Last"),
        );
      },
    );

    it("matches the intended body in 20,000 generated edits, swaps, moves and copies", () => {
      const random = makeRng(9973);
      for (let n = 0; n < 20_000; n++) {
        const title = `Plan ${n}`;
        const size = 3 + Math.floor(random() * 7);
        const i = Math.floor(random() * size);
        const j = (i + 1 + Math.floor(random() * (size - 1))) % size;
        const lines = Array.from(
          { length: size },
          (_, k) => `Line ${n} part ${k}`,
        );
        const first = `Agent ${n}`;
        const second = `Tab ${n}`;
        const render = (items: string[]) => toggle(title, ...items);
        const a = [...lines],
          b = [...lines],
          merged = [...lines];
        a[i] = first;
        b[j] = second;
        merged[i] = first;
        merged[j] = second;
        let base = render(lines);
        let candidate = render(a);
        let current = render(b);
        let expected: string | null = null;
        const authored: BodyTextRange[] = [];
        switch (n % 12) {
          case 0:
            expected = render(merged);
            break;
          case 1: {
            const extra = toggle(`Extra ${n}`, "Note");
            base += "\n" + extra + "\nTail";
            candidate += "\n" + extra + "\nEnd";
            current += "\n" + extra.replace("Note", "Changed") + "\nTail";
            expected =
              render(merged) +
              "\n" +
              extra.replace("Note", "Changed") +
              "\nEnd";
            break;
          }
          case 2: {
            const copy = toggle(title, "Copy");
            base += "\n" + copy;
            candidate += "\n" + copy;
            current = copy + "\n" + render(lines);
            break;
          }
          case 3:
            current += "\nSpacer\n" + toggle("Outer", toggle(title, "Copy"));
            break;
          case 4:
            candidate = render([...a, "Added"]);
            break;
          case 5:
            candidate =
              render(lines.filter((_, k) => k !== i)) + "\nSpacer\n" + first;
            current = render(b) + "\nSpacer";
            base += "\nSpacer";
            break;
          case 6:
            b[i] = first;
            current = render(b);
            break;
          case 7:
            base += "\nSpacer\nTail";
            candidate += "\nSpacer\nTail";
            current += "\nSpacer\n" + first;
            break;
          case 8:
            base = toggle("Outer", base);
            candidate = toggle("Outer", candidate);
            current = toggle("Outer", current);
            break;
          case 9: {
            const index = random() < 0.5 ? i : j;
            const text = `Line ${n} part ${index}`;
            const start = base.indexOf(text);
            authored.push({ start, end: start + text.length });
            if (index === i) expected = render(merged);
            break;
          }
          case 10: {
            const duplicate = `Line ${n} part ${i}`;
            base = render([...lines, duplicate]);
            candidate = render([...a, duplicate]);
            current = render([...b, duplicate]);
            break;
          }
          case 11:
            candidate = "New head\n" + base + "\nTail";
            current = "Head\n" + base + "\nNew tail";
            expected = "New head\n" + base + "\nNew tail";
            base = "Head\n" + base + "\nTail";
            break;
        }
        expect(optIn(base, candidate, current, authored), `case ${n}`).toBe(
          expected,
        );
      }
    });
  });
});

describe("revertBodyEdit", () => {
  it("takes an edit back to the exact body before it when nothing changed since", () => {
    expect(revertBodyEdit("One A\nTwo", "One\nTwo", "One A\nTwo")).toEqual({
      content: "One\nTwo",
      keptBack: [],
    });
  });

  it("keeps a later change to a block the edit didn't touch", () => {
    expect(revertBodyEdit("One A\nTwo", "One\nTwo", "One A\nTwo B")).toEqual({
      content: "One\nTwo B",
      keptBack: [],
    });
  });

  it("keeps back only the rewritten block a later change touched", () => {
    expect(revertBodyEdit("One A\nTwo A", "One\nTwo", "One AB\nTwo A")).toEqual(
      {
        content: "One AB\nTwo",
        keptBack: [{ changedTo: "One A", changedFrom: "One" }],
      },
    );
  });

  it("removes a block the edit added beside a block changed since", () => {
    expect(
      revertBodyEdit("One\nNew\nTwo", "One\nTwo", "One B\nNew\nTwo"),
    ).toEqual({ content: "One B\nTwo", keptBack: [] });
  });

  it("keeps back a removed block whose neighbor changed since", () => {
    expect(revertBodyEdit("One\nTwo", "One\nGone\nTwo", "One B\nTwo")).toEqual({
      content: "One B\nTwo",
      keptBack: [{ changedTo: "", changedFrom: "Gone" }],
    });
  });

  it("leaves a change the page already took back", () => {
    expect(revertBodyEdit("One A\nTwo", "One\nTwo", "One\nTwo B")).toEqual({
      content: "One\nTwo B",
      keptBack: [],
    });
  });

  it("leaves a page already back to the body before the edit", () => {
    expect(revertBodyEdit("A\nSame\nSame", "A\nSame", "A\nSame")).toEqual({
      content: "A\nSame",
      keptBack: [],
    });
  });

  it("refuses a page the parser can't keep in full", () => {
    expect(
      revertBodyEdit(
        "A\nB",
        "a\nB",
        "A\nB\n<table>\n<tr><td>Kept cell</td></tr>\nLATER WORDS\n</table>",
      ),
    ).toBeNull();
  });

  it("keeps back a change to a block that reads the same as another", () => {
    expect(
      revertBodyEdit("A\nSame\nSame", "A\nSame", "A2\nSame\nSame"),
    ).toEqual({
      content: "A2\nSame\nSame",
      keptBack: [{ changedTo: "Same", changedFrom: "" }],
    });
  });
});
