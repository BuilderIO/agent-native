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
import { FormQuestionEdit, FormQuestionRead } from "./FormQuestionBlock";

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
    addQuestion: vi.fn(() => "minted"),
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

  it("asks someone answering for its column and registers what it asks", () => {
    const unregister = vi.fn();
    const registerQuestion = vi.fn(() => unregister);
    const fill: FormCanvasFillValue = {
      mode: "fill",
      columns,
      answers: {},
      errors: { email: "required" },
      setAnswer: vi.fn(),
      registerQuestion,
    };
    render(fill, {
      propertyId: "email",
      required: true,
      placeholder: "you@example.com",
    });
    expect(registerQuestion).toHaveBeenCalledWith("form-question-1", {
      propertyId: "email",
      required: true,
    });
    const input =
      container.querySelector<HTMLInputElement>("#form-answer-email");
    expect(input?.placeholder).toBe("you@example.com");
    expect(container.textContent).toContain("database.formRequiredError");

    render(fill, { propertyId: "scan", required: false });
    expect(container.textContent).toBe("");
  });
});
