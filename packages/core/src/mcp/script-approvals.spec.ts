import { describe, expect, it } from "vitest";

import {
  buildScriptApprovalForm,
  expectedScriptReadRevisions,
  readScriptApprovalAnswer,
  SCRIPT_APPROVAL_FORM_LIMITS,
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

  it("counts characters as a terminal does, one per code point", () => {
    const form = buildScriptApprovalForm(
      [item("i1", { target: "😀".repeat(52) })],
      [],
    );
    expect(form.status).toBe("ok");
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
          expect([...line].length).toBeLessThanOrEqual(72);
      }
    }
    expect(scriptApprovalMessage(20, reads)).toBe(
      "Approve 20 changes a script wants to make?\nBased on 1 read from 14:02:11 UTC; 1 can't be rechecked.",
    );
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
