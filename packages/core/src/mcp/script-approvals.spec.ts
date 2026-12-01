import { describe, expect, it } from "vitest";

import {
  buildScriptApprovalForm,
  expectedScriptReadRevisions,
  readScriptApprovalAnswer,
  SCRIPT_APPROVAL_FORM_LIMITS,
  scriptApprovalColumns,
  scriptApprovalFieldText,
  scriptApprovalMessage,
  type ScriptReadRecord,
} from "./script-approvals.js";

function item(
  id: string,
  change: {
    target?: string;
    field?: string;
    now?: string;
    after?: string;
  } = {},
) {
  return {
    interruptionId: id,
    functionName: "setOwner",
    preview: [
      {
        target: change.target ?? `Row ${id}`,
        field: change.field ?? "Owner",
        now: change.now ?? "Ada",
        after: change.after ?? "Grace",
      },
    ],
  };
}

describe("buildScriptApprovalForm", () => {
  it("asks one approve-or-deny field per call, in order, with its row, field and values", () => {
    const form = buildScriptApprovalForm([item("i1"), item("i2")], []);
    expect(form.status).toBe("ok");
    if (form.status !== "ok") return;
    expect(form.requestedSchema.required).toEqual(["change_01", "change_02"]);
    expect(form.requestedSchema.properties.change_01).toEqual({
      type: "string",
      title: "Row i1 · Owner",
      description: "Now: Ada After: Grace",
      enum: ["approve", "deny"],
    });
    expect([...form.keys]).toEqual([
      ["change_01", "i1"],
      ["change_02", "i2"],
    ]);
  });

  it("fits a title of exactly 60 and a description of exactly 66 characters", () => {
    const title = "x".repeat(
      SCRIPT_APPROVAL_FORM_LIMITS.titleChars - " · Owner".length,
    );
    const after = "y".repeat(
      SCRIPT_APPROVAL_FORM_LIMITS.descriptionChars - "Now: a After: ".length,
    );
    const form = buildScriptApprovalForm(
      [item("i1", { target: title, now: "a", after })],
      [],
    );
    expect(form.status).toBe("ok");
    if (form.status !== "ok") return;
    const field = form.requestedSchema.properties.change_01;
    expect(field.title).toHaveLength(60);
    expect(field.description).toHaveLength(66);
  });

  it("asks nothing and names the change when a title is one character too long", () => {
    const form = buildScriptApprovalForm(
      [item("i1"), item("i2", { target: "x".repeat(53) })],
      [],
    );
    expect(form).toMatchObject({
      status: "too_long",
      interruptionId: "i2",
      position: 1,
    });
    if (form.status !== "too_long") return;
    expect(form.message).toContain("Change 2 (api.setOwner)");
    expect(form.message).toContain("none of these changes ran");
  });

  it("asks nothing when a description is too long or any line holds a break", () => {
    expect(
      buildScriptApprovalForm([item("i1", { after: "y".repeat(60) })], []),
    ).toMatchObject({ status: "too_long", interruptionId: "i1" });
    expect(
      buildScriptApprovalForm([item("i1", { now: "two\nlines" })], []),
    ).toMatchObject({ status: "too_long", interruptionId: "i1" });
    expect(
      buildScriptApprovalForm([item("i1", { target: "tab\there" })], []),
    ).toMatchObject({ status: "too_long", interruptionId: "i1" });
  });

  it("measures emoji as two columns each, so 52 of them do not fit a title", () => {
    const room = SCRIPT_APPROVAL_FORM_LIMITS.titleChars - " · Owner".length;
    expect(
      buildScriptApprovalForm(
        [item("i1", { target: "😀".repeat(room / 2) })],
        [],
      ).status,
    ).toBe("ok");
    expect(
      buildScriptApprovalForm(
        [item("i1", { target: "😀".repeat(room / 2 + 1) })],
        [],
      ),
    ).toMatchObject({ status: "too_long", interruptionId: "i1" });
    expect(
      buildScriptApprovalForm([item("i1", { target: "😀".repeat(52) })], []),
    ).toMatchObject({ status: "too_long", interruptionId: "i1" });
  });

  it("measures wide CJK characters as two columns each", () => {
    const room = SCRIPT_APPROVAL_FORM_LIMITS.titleChars - " · Owner".length;
    expect(
      buildScriptApprovalForm(
        [item("i1", { target: "漢".repeat(room / 2) })],
        [],
      ).status,
    ).toBe("ok");
    const form = buildScriptApprovalForm(
      [item("i1", { target: "漢".repeat(room / 2 + 1) })],
      [],
    );
    expect(form).toMatchObject({ status: "too_long", interruptionId: "i1" });
    if (form.status !== "too_long") return;
    expect(form.message).toContain("take 62 columns, past 60");
  });

  it("measures a letter with combining marks as one column", () => {
    const room = SCRIPT_APPROVAL_FORM_LIMITS.titleChars - " · Owner".length;
    const accented = "e\u0301\u0323".repeat(room);
    expect(accented.length).toBe(room * 3);
    expect(
      buildScriptApprovalForm([item("i1", { target: accented })], []).status,
    ).toBe("ok");
    expect(
      buildScriptApprovalForm([item("i1", { target: `${accented}x` })], [])
        .status,
    ).toBe("too_long");
  });

  it("measures terminal columns per grapheme, counting what a terminal may draw wide at its widest", () => {
    expect(scriptApprovalColumns("Grace")).toBe(5);
    expect(scriptApprovalColumns("😀")).toBe(2);
    expect(scriptApprovalColumns("漢字")).toBe(4);
    expect(scriptApprovalColumns("ｶ")).toBe(1);
    expect(scriptApprovalColumns("Ａ")).toBe(2);
    expect(scriptApprovalColumns("e\u0301")).toBe(1);
    expect(scriptApprovalColumns("a\u200bb")).toBe(2);
    expect(scriptApprovalColumns("1\ufe0f\u20e3")).toBe(2);
    expect(scriptApprovalColumns("❤\ufe0f")).toBe(2);
    expect(scriptApprovalColumns("👍🏽")).toBeGreaterThanOrEqual(2);
    expect(scriptApprovalColumns("👨\u200d👩\u200d👧")).toBeGreaterThanOrEqual(
      2,
    );
    expect(scriptApprovalColumns("🇺🇸")).toBeGreaterThanOrEqual(2);
  });

  it("fits an ASCII title and description at exactly their limits and refuses one column more", () => {
    const fit = item("i1", {
      target: "x".repeat(SCRIPT_APPROVAL_FORM_LIMITS.titleChars - 8),
      now: "a",
      after: "y".repeat(SCRIPT_APPROVAL_FORM_LIMITS.descriptionChars - 14),
    });
    expect(buildScriptApprovalForm([fit], []).status).toBe("ok");
    expect(
      buildScriptApprovalForm(
        [
          item("i1", {
            target: "x".repeat(SCRIPT_APPROVAL_FORM_LIMITS.titleChars - 8),
            now: "a",
            after: "y".repeat(
              SCRIPT_APPROVAL_FORM_LIMITS.descriptionChars - 13,
            ),
          }),
        ],
        [],
      ),
    ).toMatchObject({ status: "too_long", interruptionId: "i1" });
  });

  it("keeps the message to two lines of at most 72 characters", () => {
    const reads: ScriptReadRecord[] = [
      {
        action: "get-row",
        at: Date.UTC(2026, 11, 1, 14, 2, 11),
        notes: [
          { key: "a", label: "A", revision: "1", checker: "set-owner" },
          { key: "q", label: "query", revision: null, checker: "set-owner" },
        ],
      },
    ];
    for (const count of [1, 9, 25]) {
      for (const shown of [[], reads]) {
        const lines = scriptApprovalMessage(count, shown).split("\n");
        expect(lines).toHaveLength(2);
        for (const line of lines)
          expect(scriptApprovalColumns(line)).toBeLessThanOrEqual(72);
      }
    }
    expect(scriptApprovalMessage(20, reads)).toBe(
      "Approve 20 changes a script wants to make?\nRead at 14:02:11 UTC: get-row not rechecked.",
    );
  });

  it("names each read action with its count and when the script made them", () => {
    const at = Date.UTC(2026, 11, 1, 14, 2, 11);
    const read = (action: string, offset: number, revision: string | null) => ({
      action,
      at: at + offset * 1000,
      notes: [{ key: action, label: action, revision, checker: "set-owner" }],
    });
    expect(
      scriptApprovalMessage(3, [
        read("get-row", 0, "1"),
        read("get-row", 2, "1"),
        read("list-rows", 1, null),
        { ...read("set-owner", 3, "2"), written: true },
        read("get-row", 4, "1"),
      ]),
    ).toBe(
      "Approve 3 changes a script wants to make?\nRead 14:02:11-14:02:15 UTC: get-row (3), list-rows not rechecked.",
    );
  });

  it("names as many read actions as fit and counts the rest, without refusing", () => {
    const at = Date.UTC(2026, 11, 1, 14, 2, 11);
    const reads: ScriptReadRecord[] = Array.from({ length: 6 }, (_, i) => ({
      action: `list-rows-${i}`,
      at: at + i * 1000,
      notes: [{ key: `k${i}`, label: "row", revision: "1", checker: "x" }],
    }));
    const [, line] = scriptApprovalMessage(25, reads).split("\n");
    expect(line).toBe(
      "Read 14:02:11-14:02:16 UTC: list-rows-0, +5 more; run status lists them.",
    );
    expect(scriptApprovalColumns(line)).toBe(72);
    const long: ScriptReadRecord[] = [
      { ...reads[0], action: "r".repeat(80) },
      reads[1],
    ];
    expect(scriptApprovalMessage(25, long).split("\n")[1]).toBe(
      "Read 14:02:11-14:02:12 UTC: 2 actions; run status lists them.",
    );
    expect(
      buildScriptApprovalForm([item("i1")], [...reads, ...long]).status,
    ).toBe("ok");
  });
});

describe("scriptApprovalFieldText", () => {
  const rows = (afters: readonly string[]) =>
    afters.map((after, index) => ({
      target: ["Row a", "Row b", "Row c"][index] ?? "",
      field: "Owner",
      now: "Ada",
      after,
    }));

  it("lists a call's rows once when every change sets one field from one value to one value", () => {
    expect(scriptApprovalFieldText(rows(["Grace", "Grace", "Grace"]))).toEqual({
      title: "Row a, Row b, Row c · Owner",
      description: "Now: Ada After: Grace",
    });
  });

  it("pairs each row with its own values, so calls that differ never read the same", () => {
    const first = scriptApprovalFieldText(rows(["Grace", "Grace", "Lin"]));
    const second = scriptApprovalFieldText(rows(["Grace", "Lin", "Grace"]));
    expect(first).toEqual({
      title: "Row a, Row b, Row c · Owner",
      description: "Row a: Ada → Grace; Row b: Ada → Grace; Row c: Ada → Lin",
    });
    expect(second.description).toBe(
      "Row a: Ada → Grace; Row b: Ada → Lin; Row c: Ada → Grace",
    );
    expect(second).not.toEqual(first);
  });

  it("pairs each row with its field when a call changes more than one field", () => {
    expect(
      scriptApprovalFieldText([
        { target: "Row a", field: "Owner", now: "Ada", after: "Lin" },
        { target: "Row a", field: "Status", now: "Open", after: "Done" },
      ]),
    ).toEqual({
      title: "Row a · Owner, Row a · Status",
      description: "Row a · Owner: Ada → Lin; Row a · Status: Open → Done",
    });
  });

  it("quotes a value that contains the preview's own separators, so one change never reads as several", () => {
    expect(
      scriptApprovalFieldText([
        {
          target: "Row a",
          field: "Owner",
          now: "Ada",
          after: "Grace; Row b: Ada → Lin",
        },
        { target: "Row c", field: "Owner", now: "Ada", after: "Lin" },
      ]),
    ).toEqual({
      title: "Row a, Row c · Owner",
      description: 'Row a: Ada → "Grace; Row b: Ada → Lin"; Row c: Ada → Lin',
    });
    expect(
      scriptApprovalFieldText([
        {
          target: "Q3: plan",
          field: "Owner",
          now: "",
          after: 'Grace After: "Lin"',
        },
      ]),
    ).toEqual({
      title: '"Q3: plan" · Owner',
      description: 'Now: "" After: "Grace After: \\"Lin\\""',
    });
  });

  it("asks nothing and names the change when its pairing does not fit", () => {
    const form = buildScriptApprovalForm(
      [
        item("i1"),
        {
          interruptionId: "i2",
          functionName: "setOwners",
          preview: ["a", "b", "c", "d", "e"].map((key, index) => ({
            target: `Row ${key}`,
            field: "Owner",
            now: "Ada",
            after: index % 2 === 0 ? "Grace" : "Lin",
          })),
        },
      ],
      [],
    );
    expect(form).toMatchObject({
      status: "too_long",
      interruptionId: "i2",
      position: 1,
    });
    if (form.status !== "too_long") return;
    expect(form.message).toContain("Change 2 (api.setOwners)");
    expect(form.message).toContain("its values now and after take");
    expect(form.message).toContain("one call each");
  });
});

describe("readScriptApprovalAnswer", () => {
  const keys = new Map([
    ["change_01", "i1"],
    ["change_02", "i2"],
  ]);

  it("reads exactly one decision per change", () => {
    const answer = readScriptApprovalAnswer(keys, {
      action: "accept",
      entries: [
        ["change_01", "approve"],
        ["change_02", "deny"],
      ],
    });
    expect(answer.status).toBe("answered");
    if (answer.status !== "answered") return;
    expect([...answer.decisions]).toEqual([
      ["i1", "approve"],
      ["i2", "deny"],
    ]);
  });

  it("fails the whole answer for a missing, repeated or unknown change, or another value", () => {
    for (const entries of [
      [["change_01", "approve"]],
      [
        ["change_01", "approve"],
        ["change_01", "deny"],
        ["change_02", "deny"],
      ],
      [
        ["change_01", "approve"],
        ["change_02", "deny"],
        ["change_03", "approve"],
      ],
      [
        ["change_01", "approve"],
        ["change_02", "yes"],
      ],
    ] as Array<Array<[string, unknown]>>) {
      expect(
        readScriptApprovalAnswer(keys, { action: "accept", entries }).status,
      ).toBe("invalid");
    }
    expect(readScriptApprovalAnswer(keys, undefined).status).toBe("invalid");
  });

  it("counts decline and cancel as approving none", () => {
    expect(readScriptApprovalAnswer(keys, { action: "decline" })).toEqual({
      status: "none",
      action: "decline",
    });
    expect(readScriptApprovalAnswer(keys, { action: "cancel" })).toEqual({
      status: "none",
      action: "cancel",
    });
  });
});

describe("expectedScriptReadRevisions", () => {
  it("expects each key's latest revision, the run's own writes included", () => {
    const expected = expectedScriptReadRevisions([
      {
        action: "get-row",
        at: 1,
        notes: [
          { key: "a", label: "A", revision: "1", checker: "set-owner" },
          { key: "b", label: "B", revision: "5", checker: "set-owner" },
        ],
      },
      {
        action: "set-owner",
        at: 2,
        written: true,
        notes: [{ key: "a", label: "A", revision: "2", checker: "set-owner" }],
      },
      {
        action: "search-rows",
        at: 3,
        notes: [{ key: "b", label: "B", revision: null, checker: "set-owner" }],
      },
    ]);
    expect(
      [...expected.values()].map(({ note, revision }) => [note.key, revision]),
    ).toEqual([
      ["a", "2"],
      ["b", "5"],
    ]);
  });
});
