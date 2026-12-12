import { describe, expect, it } from "vitest";

import { codeSuggestionLines } from "./code-suggestion-lines";

const code = [
  "const [expense] = await db.select().from(expenses);",
  "console.log(expense.total);",
  "return expense;",
].join("\n");

const lineAt = (text: string, line: number) => {
  let start = 0;
  for (let index = 0; index < line; index++) {
    const next = text.indexOf("\n", start);
    if (next < 0) return text.length;
    start = next + 1;
  }
  return start;
};

describe("codeSuggestionLines", () => {
  it("keeps a rename that swaps one name per line inline", () => {
    const pieces = [
      code.indexOf("expense]"),
      code.indexOf("expense.total"),
      code.lastIndexOf("expense"),
    ].map((from) => ({ from, to: from + "expense".length, text: "receipt" }));

    expect(codeSuggestionLines(code, pieces)).toBeNull();
  });

  it("removes the lines a rewrite changes and writes its new lines after them", () => {
    const rewritten = [
      "const rows = await db.select().from(receipts).where(eq(receipts.id, id)).limit(1);",
      "if (!rows.length) throw new Error(`No receipt ${id}`);",
      'logger.info({ total: rows[0].total }, "loaded receipt");',
      "return rows[0];",
    ];

    expect(
      codeSuggestionLines(code, [
        { from: 0, to: code.length, text: rewritten.join("\n") },
      ]),
    ).toEqual({
      from: 0,
      to: code.length,
      removed: [
        { from: 0, to: lineAt(code, 1) - 1 },
        { from: lineAt(code, 1), to: lineAt(code, 2) - 1 },
        { from: lineAt(code, 2), to: code.length },
      ],
      added: [
        {
          at: code.length,
          lines: rewritten.map((text) => ({ kind: "added", text })),
        },
      ],
    });
  });

  it("marks the part of a line that differs when most of it stays", () => {
    const line = lineAt(code, 1);
    const from = code.indexOf("log(");
    const plan = codeSuggestionLines(code, [
      { from, to: from + "log".length, text: "info" },
      {
        from: code.indexOf("expense.total"),
        to: code.indexOf("expense.total") + "expense".length,
        text: "receipt",
      },
    ]);

    expect(plan?.removed).toEqual([
      {
        from: line,
        to: lineAt(code, 2) - 1,
        changed: { from, to: code.indexOf(".total") },
      },
    ]);
    expect(plan?.added).toEqual([
      {
        at: lineAt(code, 2),
        lines: [
          {
            kind: "added",
            text: "console.info(receipt.total);",
            changedFrom: "console.".length,
            changedTo: "console.info(receipt".length,
          },
        ],
      },
    ]);
  });

  it("marks neither line of a pair when little of the longer one stays", () => {
    expect(
      codeSuggestionLines("const total = 1;", [
        { from: 6, to: 15, text: "sum = add(1, 2)" },
      ]),
    ).toEqual({
      from: 0,
      to: 16,
      removed: [{ from: 0, to: 16 }],
      added: [
        { at: 16, lines: [{ kind: "added", text: "const sum = add(1, 2);" }] },
      ],
    });
  });

  it("places added lines where they go, with nothing removed", () => {
    const end = lineAt(code, 2) - 1;

    expect(
      codeSuggestionLines(code, [
        { from: end, to: end, text: "\nif (!expense) return null;" },
      ]),
    ).toEqual({
      from: lineAt(code, 1),
      to: end,
      removed: [],
      added: [
        {
          at: lineAt(code, 2),
          lines: [{ kind: "added", text: "if (!expense) return null;" }],
        },
      ],
    });
  });

  it("places a new last line at the end of the code", () => {
    expect(
      codeSuggestionLines(code, [
        { from: code.length, to: code.length, text: "\n// done" },
      ])?.added,
    ).toEqual([
      { at: code.length, lines: [{ kind: "added", text: "// done" }] },
    ]);
  });

  it("removes a whole line and a blank one", () => {
    const second = lineAt(code, 1);
    expect(
      codeSuggestionLines(code, [
        { from: second, to: lineAt(code, 2), text: "" },
      ]),
    ).toMatchObject({
      removed: [{ from: second, to: lineAt(code, 2) - 1 }],
      added: [],
    });
    expect(
      codeSuggestionLines("a\n\nb", [{ from: 1, to: 2, text: "" }])?.removed,
    ).toEqual([{ from: 2, to: 2 }]);
  });

  it("draws nothing for pieces it can't read together", () => {
    expect(codeSuggestionLines(code, [])).toBeNull();
    expect(
      codeSuggestionLines(code, [
        { from: 0, to: 10, text: "a b" },
        { from: 5, to: 12, text: "c d" },
      ]),
    ).toBeNull();
    expect(
      codeSuggestionLines(code, [
        { from: 0, to: code.length + 1, text: "a b" },
      ]),
    ).toBeNull();
  });
});
