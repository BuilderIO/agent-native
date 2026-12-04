// @vitest-environment happy-dom

import { useAgentEngineConfigured } from "@agent-native/core/client/agent-chat";
import type { ContentRule, ContentRuleRun } from "@shared/content-rules";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  byLabel,
  click,
  press,
  renderUi,
  typeInto,
} from "@/test-utils/render-ui";

import { ContentRulesDialog } from "./ContentRulesDialog";

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@agent-native/core/client/agent-chat", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/agent-chat")
  >()),
  useAgentEngineConfigured: vi.fn(),
}));

const STAGE_OPTIONS = [
  { id: "todo", name: "To do", color: "gray" },
  { id: "done", name: "Done", color: "green" },
];

const collection = {
  database: { id: "db-1", documentId: "doc-db" },
  properties: [],
  mutationContract: {
    target: {
      authorityScope: { type: "personal", ownerEmail: "owner@example.com" },
      spaceId: "",
      databaseId: "db-1",
      databaseDocumentId: "doc-db",
    },
    schemaRevision: "schema-1",
    naturalKeyPropertyId: null,
    properties: [
      {
        id: "stage",
        name: "Stage",
        type: "status",
        writable: true,
        sourceManaged: false,
        systemRole: null,
        acceptedShape: null,
        options: { options: STAGE_OPTIONS },
      },
      {
        id: "done-on",
        name: "Done on",
        type: "date",
        writable: true,
        sourceManaged: false,
        systemRole: null,
        acceptedShape: null,
        options: {},
      },
      {
        id: "closed-by",
        name: "Closed by",
        type: "person",
        writable: true,
        sourceManaged: false,
        systemRole: null,
        acceptedShape: null,
        options: {},
      },
      {
        id: "region",
        name: "Region",
        type: "multi_select",
        writable: true,
        sourceManaged: false,
        systemRole: null,
        acceptedShape: null,
        options: {
          options: [
            { id: "north,west", name: "North-west", color: "blue" },
            { id: "south", name: "South", color: "gray" },
          ],
        },
      },
      {
        id: "summary",
        name: "Summary",
        type: "text",
        writable: true,
        sourceManaged: false,
        systemRole: null,
        acceptedShape: null,
        options: {},
      },
    ],
  },
};

const doneRule: ContentRule = {
  id: "rule-1",
  databaseId: "db-1",
  databaseDocumentId: "db-doc-1",
  enabled: true,
  version: 3,
  trigger: { kind: "property.changed", propertyId: "stage", to: ["done"] },
  condition: null,
  action: { kind: "set", propertyId: "done-on", value: { kind: "today" } },
  pausedReason: null,
  dailyFills: null,
  createdBy: "owner@example.com",
  createdAt: "2026-12-02T15:00:00.000Z",
  updatedAt: "2026-12-02T15:00:00.000Z",
};

const fillRule: ContentRule = {
  ...doneRule,
  id: "rule-fill",
  version: 1,
  trigger: { kind: "row.added" },
  action: {
    kind: "fill-ai",
    propertyId: "region",
    instruction: "The region the article covers",
  },
  dailyFills: {
    used: 200,
    limit: 200,
    resumesAt: "2026-12-03T18:30:00.000Z",
  },
};

function runOf(
  id: string,
  overrides: Partial<ContentRuleRun> = {},
): ContentRuleRun {
  return {
    id,
    ruleId: "rule-1",
    ruleVersion: 3,
    documentId: `row-${id}`,
    rowTitle: `Row ${id}`,
    eventType: "property.changed",
    actorEmail: "owner@example.com",
    actorKind: "human",
    status: "done",
    reason: null,
    error: null,
    value: null,
    repeat: false,
    attempts: 1,
    nextAttemptAt: null,
    createdAt: "2026-12-02T15:00:00.000Z",
    settledAt: "2026-12-02T15:00:01.000Z",
    ...overrides,
  };
}

let storedRules: ContentRule[];
let storedRuns: ContentRuleRun[] | null;
const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
  });
const urlOf = (input: RequestInfo | URL) =>
  input instanceof Request ? input.url : input.toString();
const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = urlOf(input);
  const body = init?.body ? JSON.parse(init.body as string) : {};
  if (url.includes("get-content-database")) return json(collection);
  if (url.includes("list-content-rule-runs")) {
    return storedRuns
      ? json({ runs: storedRuns })
      : new Response("Unavailable", { status: 500 });
  }
  if (url.includes("list-content-rules")) return json({ rules: storedRules });
  if (url.includes("create-content-rule")) {
    const rule = { ...doneRule, ...body, id: "rule-new", version: 1 };
    storedRules = [...storedRules, rule];
    return json(rule);
  }
  if (url.includes("update-content-rule")) {
    storedRules = storedRules.map((rule) =>
      rule.id === body.ruleId
        ? { ...rule, ...body, version: rule.version + 1 }
        : rule,
    );
    return json(storedRules.find((rule) => rule.id === body.ruleId));
  }
  if (url.includes("delete-content-rule")) {
    storedRules = storedRules.filter((rule) => rule.id !== body.ruleId);
    return json({ deleted: true });
  }
  return json({});
});
const bodiesOf = (action: string) =>
  fetch.mock.calls
    .filter(([input]) => urlOf(input).includes(action))
    .map(([, init]) => JSON.parse((init?.body as string | undefined) ?? "{}"));

const has = (selector: string) =>
  document.body.querySelector(selector) !== null;

function byText(text: string, selector = "button") {
  const element = Array.from(
    document.body.querySelectorAll<HTMLElement>(selector),
  ).find((candidate) => candidate.textContent.trim() === text);
  if (!element) throw new Error(`No ${selector} with text "${text}"`);
  return element;
}

function runCard(title: string) {
  const card = Array.from(
    document.body.querySelectorAll<HTMLElement>("[data-content-rule-run]"),
  ).find((candidate) => candidate.textContent.includes(title));
  if (!card) throw new Error(`No run for "${title}"`);
  return card;
}

function selectFor(labelText: string) {
  const label = byText(labelText, "label") as HTMLLabelElement;
  const select = document.getElementById(label.htmlFor);
  if (!(select instanceof HTMLSelectElement)) {
    throw new Error(`No select for "${labelText}"`);
  }
  return select;
}

function instructionBox() {
  const label = byText("contentRules.instruction", "label") as HTMLLabelElement;
  const box = document.getElementById(label.htmlFor);
  if (!(box instanceof HTMLTextAreaElement)) {
    throw new Error('No text box for "contentRules.instruction"');
  }
  return box;
}

async function choose(select: HTMLSelectElement, value: string) {
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

async function open() {
  renderUi(
    <ContentRulesDialog documentId="doc-db" open onOpenChange={() => {}} />,
  );
  await vi.waitFor(() =>
    expect(
      document.body.textContent.includes("contentRules.empty") ||
        has("[data-content-rule]"),
    ).toBe(true),
  );
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetch);
  fetch.mockClear();
  vi.mocked(useAgentEngineConfigured).mockReturnValue({
    canChat: true,
    missing: false,
    state: "configured",
  });
  storedRules = [];
  storedRuns = [];
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ContentRulesDialog", () => {
  it("adds a rule from its parts", async () => {
    await open();
    expect(document.body.textContent).toContain("contentRules.empty");

    await click(byText("contentRules.addRule"));
    expect(selectFor("contentRules.column").value).toBe("stage");
    expect(selectFor("contentRules.columnToSet").value).toBe("done-on");
    expect(selectFor("contentRules.to").value).toBe("today");
    await choose(selectFor("contentRules.changesTo"), "done");
    const form = document.body.querySelector("[data-content-rule-editor]");
    await act(async () => {
      form?.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });
    await vi.waitFor(() =>
      expect(has('[data-content-rule="rule-new"]')).toBe(true),
    );

    expect(bodiesOf("create-content-rule")).toEqual([
      {
        databaseId: "db-1",
        trigger: {
          kind: "property.changed",
          propertyId: "stage",
          to: ["done"],
        },
        condition: null,
        action: {
          kind: "set",
          propertyId: "done-on",
          value: { kind: "today" },
        },
      },
    ]);
    expect(document.body.querySelector("[data-content-rule-editor]")).toBe(
      null,
    );
    expect(
      document.body.querySelector('[data-content-rule="rule-new"]'),
    ).not.toBe(null);
  });

  it("waits for the Only if value before it saves", async () => {
    await open();
    await click(byText("contentRules.addRule"));
    const onlyIf = byText("contentRules.onlyIf", "label") as HTMLLabelElement;
    const box = document.getElementById(onlyIf.htmlFor);
    if (!box) throw new Error("No Only if box");
    await click(box);
    const save = byText("contentRules.save") as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    await choose(byLabel<HTMLSelectElement>("contentRules.is"), "todo");
    expect(save.disabled).toBe(false);
    await click(save);
    await vi.waitFor(() =>
      expect(bodiesOf("create-content-rule")).toHaveLength(1),
    );
    expect(bodiesOf("create-content-rule")).toEqual([
      expect.objectContaining({
        condition: { propertyId: "stage", anyOf: ["todo"] },
      }),
    ]);
  });

  it("offers who made the change for a person column", async () => {
    await open();
    await click(byText("contentRules.addRule"));
    await choose(selectFor("contentRules.when"), "row.added");
    await choose(selectFor("contentRules.columnToSet"), "closed-by");

    expect(selectFor("contentRules.to").value).toBe("actor");
    expect(
      Array.from(selectFor("contentRules.to").options).map(
        (option) => option.value,
      ),
    ).toEqual(["actor", "fixed", "empty"]);
  });

  it("reads each rule as a sentence, turns it off, and deletes it after a second click", async () => {
    storedRules = [doneRule];
    await open();

    const card = document.body.querySelector('[data-content-rule="rule-1"]');
    expect(card?.textContent).toContain(
      'contentRules.sentenceChangesTo:{"column":"Stage","value":"Done"}',
    );
    expect(card?.textContent).toContain(
      'contentRules.sentenceSet:{"column":"Done on","value":"contentRules.sentenceValueToday"}',
    );

    await click(byLabel("contentRules.ruleOn"));
    await vi.waitFor(() =>
      expect(bodiesOf("update-content-rule")).toHaveLength(1),
    );
    expect(bodiesOf("update-content-rule")).toEqual([
      { ruleId: "rule-1", expectedVersion: 3, enabled: false },
    ]);

    await click(byText("contentRules.delete"));
    expect(bodiesOf("delete-content-rule")).toEqual([]);
    await click(byText("contentRules.confirmDelete"));
    await vi.waitFor(() =>
      expect(has('[data-content-rule="rule-1"]')).toBe(false),
    );
    expect(bodiesOf("delete-content-rule")).toEqual([{ ruleId: "rule-1" }]);
    expect(document.body.querySelector('[data-content-rule="rule-1"]')).toBe(
      null,
    );
  });

  it("lists what each run did", async () => {
    storedRules = [doneRule];
    storedRuns = [
      runOf("a"),
      runOf("b", { status: "skipped", reason: "already-set" }),
      runOf("c", {
        status: "pending",
        error: "The column this rule sets was deleted.",
        nextAttemptAt: "2026-12-02T15:01:00.000Z",
        settledAt: null,
      }),
      runOf("d", { status: "failed", error: "Boom", eventType: "row.added" }),
      runOf("e", { status: "done", repeat: true, actorKind: "agent" }),
    ];
    await open();

    await click(byText("contentRules.tabRuns"));
    await vi.waitFor(() =>
      expect(
        document.body.querySelectorAll("[data-content-rule-run]"),
      ).toHaveLength(5),
    );

    const text = document.body.textContent;
    expect(text).toContain("Row a");
    expect(text).toContain("contentRules.runDone");
    expect(text).toContain(
      'contentRules.runSkipped:{"reason":"contentRules.reasonAlreadySet"}',
    );
    expect(text).toContain("contentRules.runRetrying:");
    expect(text).toContain("The column this rule sets was deleted.");
    expect(text).toContain('contentRules.runFailed:{"error":"Boom"}');
    expect(text).toContain("contentRules.runRepeat");
    expect(text).toContain(
      'contentRules.runRowAdded:{"who":"owner@example.com"}',
    );
    expect(text).toContain("contentRules.runByAgent");
  });

  it("sends only the part you changed, so choices the editor can't show stay", async () => {
    storedRules = [
      {
        ...doneRule,
        trigger: {
          kind: "property.changed",
          propertyId: "stage",
          to: ["todo", "done"],
        },
        condition: { propertyId: "stage", anyOf: ["todo", "done"] },
      },
    ];
    await open();

    await click(byText("contentRules.edit"));
    await choose(selectFor("contentRules.to"), "empty");
    await click(byText("contentRules.save"));
    await vi.waitFor(() =>
      expect(bodiesOf("update-content-rule")).toHaveLength(1),
    );

    expect(bodiesOf("update-content-rule")).toEqual([
      {
        ruleId: "rule-1",
        expectedVersion: 3,
        action: {
          kind: "set",
          propertyId: "done-on",
          value: { kind: "empty" },
        },
      },
    ]);
  });

  it("keeps an option whose id has a comma whole when a rule sets it", async () => {
    await open();
    await click(byText("contentRules.addRule"));
    await choose(selectFor("contentRules.when"), "row.added");
    await choose(selectFor("contentRules.columnToSet"), "region");
    await choose(
      byLabel<HTMLSelectElement>("contentRules.value"),
      "north,west",
    );
    await click(byText("contentRules.save"));
    await vi.waitFor(() =>
      expect(bodiesOf("create-content-rule")).toHaveLength(1),
    );

    expect(bodiesOf("create-content-rule")).toEqual([
      expect.objectContaining({
        action: {
          kind: "set",
          propertyId: "region",
          value: { kind: "fixed", value: ["north,west"] },
        },
      }),
    ]);
  });

  it("names a run of an earlier version of its rule without today's sentence", async () => {
    storedRules = [doneRule];
    storedRuns = [runOf("old", { ruleVersion: 2 }), runOf("now")];
    await open();

    await click(byText("contentRules.tabRuns"));
    await vi.waitFor(() =>
      expect(
        document.body.querySelectorAll("[data-content-rule-run]"),
      ).toHaveLength(2),
    );

    const old = runCard("Row old").textContent;
    const now = runCard("Row now").textContent;
    expect(old).toContain("contentRules.runEarlierRule");
    expect(old).not.toContain("contentRules.sentenceSet");
    expect(now).toContain("contentRules.sentenceSet");
    expect(now).not.toContain("contentRules.runEarlierRule");
  });

  it("says when the runs can't load instead of showing none", async () => {
    storedRules = [doneRule];
    storedRuns = null;
    await open();

    await click(byText("contentRules.tabRuns"));
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("contentRules.loadFailed"),
    );
    expect(document.body.textContent).not.toContain("contentRules.runsEmpty");
  });

  it("adds a rule that fills a column with AI, saved from the instruction box", async () => {
    await open();
    await click(byText("contentRules.addRule"));
    await choose(selectFor("contentRules.when"), "row.added");
    await choose(selectFor("contentRules.then"), "fill-ai");
    expect(has("[data-content-rule-fill]")).toBe(true);
    const column = selectFor("contentRules.columnToFill");
    expect(Array.from(column.options).map((option) => option.value)).toEqual([
      "region",
      "summary",
    ]);
    await choose(column, "summary");
    const save = byText("contentRules.save");
    expect((save as HTMLButtonElement).disabled).toBe(true);
    const instruction = instructionBox();
    await typeInto(instruction, "  A one-line summary of the page ");
    expect((save as HTMLButtonElement).disabled).toBe(false);
    expect(document.body.textContent).toContain(
      'contentRules.fillNote:{"limit":200}',
    );
    await press(instruction, "Enter", { ctrlKey: true });
    await vi.waitFor(() =>
      expect(has('[data-content-rule="rule-new"]')).toBe(true),
    );

    expect(bodiesOf("create-content-rule")).toEqual([
      {
        databaseId: "db-1",
        trigger: { kind: "row.added" },
        condition: null,
        action: {
          kind: "fill-ai",
          propertyId: "summary",
          instruction: "A one-line summary of the page",
        },
      },
    ]);
    expect(document.body.textContent).toContain(
      'contentRules.sentenceFill:{"column":"Summary","instruction":"A one-line summary of the page"}',
    );
  });

  it("won't save a Fill with AI rule until AI is set up", async () => {
    vi.mocked(useAgentEngineConfigured).mockReturnValue({
      canChat: false,
      missing: true,
      state: "missing",
    });
    await open();
    await click(byText("contentRules.addRule"));
    await choose(selectFor("contentRules.then"), "fill-ai");
    await typeInto(instructionBox(), "A one-line summary");

    const alert = document.body.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain("contentRules.needsAiSetup");
    expect((byText("contentRules.save") as HTMLButtonElement).disabled).toBe(
      true,
    );
    const opened = vi.fn();
    window.addEventListener("agent-panel:open", opened);
    await click(byText("contentRules.setUpAi"));
    window.removeEventListener("agent-panel:open", opened);
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it("shows a filling run, what AI wrote, why it skipped, and the daily limit", async () => {
    storedRules = [fillRule];
    storedRuns = [
      runOf("a", {
        ruleId: "rule-fill",
        ruleVersion: 1,
        status: "filling",
        settledAt: null,
      }),
      runOf("b", {
        ruleId: "rule-fill",
        ruleVersion: 1,
        value: ["north,west", "south"],
      }),
      runOf("c", {
        ruleId: "rule-fill",
        ruleVersion: 1,
        status: "skipped",
        reason: "nothing-to-fill",
        error: "The page is empty.",
      }),
      runOf("d", {
        ruleId: "rule-fill",
        ruleVersion: 1,
        status: "pending",
        reason: "daily-limit",
        attempts: 0,
        nextAttemptAt: "2026-12-03T18:30:00.000Z",
        settledAt: null,
      }),
    ];
    await open();

    const card = document.body.querySelector('[data-content-rule="rule-fill"]');
    expect(
      card?.querySelector("[data-content-rule-daily-limit]")?.textContent,
    ).toContain('contentRules.atDailyLimit:{"limit":200,"time":');

    await click(byText("contentRules.tabRuns"));
    await vi.waitFor(() =>
      expect(
        document.body.querySelectorAll("[data-content-rule-run]"),
      ).toHaveLength(4),
    );
    expect(runCard("Row a").textContent).toContain("contentRules.runFilling");
    expect(runCard("Row b").textContent).toContain(
      'contentRules.runDoneValue:{"value":"North-west, South"}',
    );
    expect(runCard("Row c").textContent).toContain(
      'contentRules.runSkippedDetail:{"reason":"contentRules.reasonNothingToFill","detail":"The page is empty."}',
    );
    expect(runCard("Row d").textContent).toContain(
      "contentRules.runWaitingLimit:",
    );
    expect(runCard("Row d").querySelector(".text-destructive")).toBeNull();
  });
});
