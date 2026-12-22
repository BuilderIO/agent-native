// @vitest-environment happy-dom

import type { BlockRenderContext } from "@agent-native/core/blocks/server";
import type { FormQuestionData } from "@shared/form-question-block";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, values?: Record<string, string>) =>
    key === "formCanvas.untitledQuestion"
      ? "Untitled question"
      : values?.name
        ? `${key}:${values.name}`
        : key,
}));

vi.mock("@/hooks/use-content-database", () => ({
  useSubmitContentDatabaseForm: () => ({ mutateAsync: vi.fn() }),
}));

import {
  FormCanvasContext,
  type FormCanvasColumn,
  type FormCanvasEditValue,
  type FormCanvasFillValue,
  type FormCanvasValue,
} from "./form-canvas-context";
import {
  FormQuestionEdit,
  FormQuestionRead,
  wordingDraftCommit,
} from "./FormQuestionBlock";

const ctx = { dialect: "nfm" } as BlockRenderContext;

function column(
  id: string,
  name: string,
  extra: Partial<FormCanvasColumn> = {},
): FormCanvasColumn {
  return {
    id,
    name,
    type: "email",
    answerType: "email",
    choices: [],
    primaryBody: false,
    status: "ready",
    ...extra,
  };
}

const columns = new Map([
  ["email", column("email", "Your email address")],
  [
    "new",
    column("new", "Untitled question 2", { type: "text", answerType: "text" }),
  ],
  [
    "scan",
    column("scan", "Consent scan", { type: "files_media", answerType: null }),
  ],
]);

function editValue(overrides: Partial<FormCanvasEditValue> = {}) {
  return {
    mode: "edit",
    form: null,
    loading: false,
    canEdit: true,
    columns,
    prepareQuestion: vi.fn(() => ({
      propertyId: "minted",
      commit: vi.fn(),
      cancel: vi.fn(),
    })),
    retryColumn: vi.fn(),
    renameQuestion: vi.fn(),
    changeKind: vi.fn(async () => true),
    editChoices: vi.fn(async () => true),
    ...overrides,
  } satisfies FormCanvasEditValue;
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function render(
  value: FormCanvasValue | null,
  data: FormQuestionData,
  options: { edit?: boolean; onChange?: (data: FormQuestionData) => void } = {},
) {
  act(() => {
    root.render(
      <FormCanvasContext.Provider value={value}>
        {options.edit ? (
          <FormQuestionEdit
            data={data}
            blockId="form-question-1"
            ctx={ctx}
            editable
            onChange={options.onChange ?? vi.fn()}
          />
        ) : (
          <FormQuestionRead data={data} blockId="form-question-1" ctx={ctx} />
        )}
      </FormCanvasContext.Provider>,
    );
  });
}

describe("a form question block", () => {
  it("says where it works when the page is not a form's page", () => {
    render(null, { propertyId: "email", required: true });
    expect(container.textContent).toContain("formCanvas.outsideForm");
  });

  it("shows a reader the wording, help and required mark with no settings", () => {
    render(editValue({ canEdit: false }), {
      propertyId: "email",
      required: true,
      help: "Only for scheduling.",
    });
    expect(container.textContent).toContain("Your email address");
    expect(container.textContent).toContain("Only for scheduling.");
    expect(container.textContent).toContain("*");
    expect(
      container.querySelector('[aria-label="formCanvas.settings"]'),
    ).toBeNull();
    expect(container.querySelector('[role="switch"]')).toBeNull();
  });

  it("says when its column was deleted or can't be asked on a form", () => {
    render(editValue({ canEdit: false }), {
      propertyId: "gone",
      required: false,
    });
    expect(container.textContent).toContain("formCanvas.columnDeleted");
    render(editValue({ canEdit: false }), {
      propertyId: "scan",
      required: false,
    });
    expect(container.textContent).toContain("formCanvas.unanswerable");
  });

  it("lets an editor rename its column and flip Required from the page", () => {
    const value = editValue();
    const onChange = vi.fn();
    render(
      value,
      { propertyId: "new", required: false },
      { edit: true, onChange },
    );

    const wording = container.querySelector<HTMLTextAreaElement>(
      'textarea[aria-label="formCanvas.wordingLabel"]',
    );
    expect(wording?.value).toBe("");
    expect(wording?.placeholder).toBe("formCanvas.wordingPlaceholder");
    act(() => {
      wording?.focus();
      const setter = Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value",
      )?.set;
      setter?.call(wording, "How many hours do you sleep?");
      wording?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => {
      wording?.blur();
    });
    expect(value.renameQuestion).toHaveBeenCalledWith(
      "new",
      "How many hours do you sleep?",
    );

    act(() => {
      container.querySelector<HTMLButtonElement>('[role="switch"]')?.click();
    });
    expect(onChange).toHaveBeenCalledWith({
      propertyId: "new",
      required: true,
    });
    expect(
      container.querySelector('[aria-label="formCanvas.settings"]'),
    ).not.toBeNull();
  });

  it("asks someone answering for the column the form asks at this block", () => {
    const fill: FormCanvasFillValue = {
      mode: "fill",
      columns,
      questions: new Map([
        ["form-question-1", { key: "email", required: true }],
      ]),
      answers: {},
      errors: { email: "required" },
      setAnswer: vi.fn(),
    };
    render(fill, {
      propertyId: "email",
      required: true,
      placeholder: "you@example.com",
    });
    const input = container.querySelector<HTMLInputElement>(
      '[id$="form-answer-email"]',
    );
    expect(input?.placeholder).toBe("you@example.com");
    expect(container.textContent).toContain("database.formRequiredError");
  });

  it("gives each form on a page its own field ids, so two forms asking the same question don't share labels, help or errors", () => {
    const fill = (help: string): FormCanvasFillValue => ({
      mode: "fill",
      columns,
      questions: new Map([
        ["form-question-1", { key: "email", required: true }],
      ]),
      answers: {},
      errors: { email: help },
      setAnswer: vi.fn(),
    });
    act(() => {
      root.render(
        <>
          {["Sleep study intake", "Diet study intake"].map((form) => (
            <section key={form} aria-label={form}>
              <FormCanvasContext.Provider value={fill(`${form} error`)}>
                <FormQuestionRead
                  data={{ propertyId: "email", required: true, help: form }}
                  blockId="form-question-1"
                  ctx={ctx}
                />
              </FormCanvasContext.Provider>
            </section>
          ))}
        </>,
      );
    });
    const inputs = [
      ...container.querySelectorAll<HTMLInputElement>(
        '[id$="form-answer-email"]',
      ),
    ];

    expect(inputs).toHaveLength(2);
    expect(new Set(inputs.map((input) => input.id)).size).toBe(2);
    for (const input of inputs) {
      const form = input.closest("section")?.getAttribute("aria-label");
      const label = container.querySelector(`label[for="${input.id}"]`);
      const described = (input.getAttribute("aria-describedby") ?? "")
        .split(" ")
        .filter(Boolean)
        .map((id) => document.getElementById(id)?.textContent);
      expect(label?.closest("section")?.getAttribute("aria-label")).toBe(form);
      expect(described).toEqual([form, `${form} error`]);
    }
  });

  it("asks nothing at a second copy of a question the form already asks", () => {
    render(
      {
        mode: "fill",
        columns,
        questions: new Map([
          ["form-question-0", { key: "email", required: false }],
        ]),
        answers: {},
        errors: {},
        setAnswer: vi.fn(),
      },
      { propertyId: "email", required: true },
    );
    expect(container.textContent).toBe("");
  });

  it("gives a required files question an answer box, as answering it requires", () => {
    render(
      {
        mode: "fill",
        columns,
        questions: new Map([
          ["form-question-1", { key: "scan", required: true }],
        ]),
        answers: {},
        errors: {},
        setAnswer: vi.fn(),
      },
      { propertyId: "scan", required: true },
    );
    expect(container.querySelector('[id$="form-answer-scan"]')).not.toBeNull();
    expect(container.textContent).toContain("Consent scan");
  });

  it("shows a reader a second copy of a question as the note, not a second answer box", () => {
    const form = {
      databaseId: "db",
      viewId: "intake",
      viewName: "Intake",
      databaseDocumentId: "db-doc",
      pageDocumentId: "page",
      pageAvailable: true,
      canEdit: false,
      columns: [],
      fill: {
        status: "ready" as const,
        questions: [
          { key: "email", blockId: "form-question-0", required: true },
        ],
      },
      page: null,
    };
    render(editValue({ canEdit: false, form }), {
      propertyId: "email",
      required: false,
    });
    expect(container.textContent).toContain(
      "formCanvas.askedTwice:Your email address",
    );
    expect(container.querySelector("input")).toBeNull();
  });

  it("saves wording only when someone typed, for the column they typed for", () => {
    expect(wordingDraftCommit(null, "email", "Old wording")).toBeNull();
    expect(wordingDraftCommit("email", "email", "New")).toEqual({
      commit: "New",
    });
    expect(wordingDraftCommit("email", "new", "New")).toBe("conflict");
  });

  it("keeps a collaborator's rename when a focused question loses focus untouched", () => {
    const value = editValue();
    render(value, { propertyId: "email", required: false }, { edit: true });
    const wording = container.querySelector<HTMLTextAreaElement>(
      'textarea[aria-label="formCanvas.wordingLabel"]',
    );
    act(() => wording?.focus());
    act(() => wording?.blur());
    expect(value.renameQuestion).not.toHaveBeenCalled();
  });

  it("drops a draft typed before the question started asking another column", () => {
    const value = editValue();
    render(value, { propertyId: "email", required: false }, { edit: true });
    const wording = container.querySelector<HTMLTextAreaElement>(
      'textarea[aria-label="formCanvas.wordingLabel"]',
    );
    act(() => {
      wording?.focus();
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value",
      )?.set?.call(wording, "Where can we reach you?");
      wording?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    render(value, { propertyId: "new", required: false }, { edit: true });
    act(() => {
      container
        .querySelector<HTMLTextAreaElement>(
          'textarea[aria-label="formCanvas.wordingLabel"]',
        )
        ?.blur();
    });
    expect(value.renameQuestion).not.toHaveBeenCalled();
  });
});
