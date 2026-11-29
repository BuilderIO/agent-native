// @vitest-environment happy-dom

import type { Document } from "@shared/api";
import type {
  ContentFormPage,
  SharedContentFormPage,
} from "@shared/form-page-schemas";
import { formQuestionBlockRaw } from "@shared/form-question-block";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  read: undefined as { form: SharedContentFormPage } | undefined,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@/hooks/use-content-form-page", () => ({
  useContentFormPage: () => ({ data: mocks.read, isLoading: false }),
  useInvalidateContentFormPage: () => () => {},
  callContentFormQuestionAction: vi.fn(),
  contentFormQuestionErrorMessage: () => "",
}));

import { useFormCanvas, type FormCanvasValue } from "./form-canvas-context";
import {
  FormPageProvider,
  mayBeFormPage,
  mergeFormCanvasColumns,
} from "./FormPageProvider";

const form: ContentFormPage = {
  databaseId: "db",
  viewId: "intake",
  viewName: "Intake",
  databaseDocumentId: "db-doc",
  pageDocumentId: "page",
  pageAvailable: true,
  canEdit: true,
  columns: [
    {
      id: "email",
      name: "Email",
      type: "email",
      answerType: "email",
      choices: [],
      primaryBody: false,
    },
  ],
  fill: null,
  page: null,
};

describe("the canvas's columns", () => {
  it("shows a pending rename and falls back to the saved name once it's cleared", () => {
    expect(
      mergeFormCanvasColumns(
        form,
        new Map([["email", { id: "email", name: "Your email address" }]]),
      ).get("email")?.name,
    ).toBe("Your email address");
    expect(
      mergeFormCanvasColumns(
        form,
        new Map([["email", { id: "email", name: undefined }]]),
      ).get("email"),
    ).toMatchObject({ name: "Email", type: "email", status: "ready" });
  });

  it("adds a column still being made and follows a new kind of answer", () => {
    const columns = mergeFormCanvasColumns(
      form,
      new Map([
        [
          "fqNew",
          {
            id: "fqNew",
            name: "Untitled question",
            type: "number",
            status: "creating",
          },
        ],
        ["email", { id: "email", type: "text" }],
      ]),
    );
    expect(columns.get("fqNew")).toMatchObject({
      answerType: "number",
      status: "creating",
    });
    expect(columns.get("email")).toMatchObject({
      name: "Email",
      type: "text",
      answerType: "text",
    });
  });
});

describe("which pages ask whether they are a form's page", () => {
  const files = {
    id: "files-db",
    kind: "database" as const,
    title: "Personal",
    description: "",
  };
  it("asks for a page shared with a reader who can't see where it sits, only when it holds a question", () => {
    const question = formQuestionBlockRaw("q1", {
      propertyId: "email",
      required: true,
    });
    expect(
      mayBeFormPage({
        parentId: null,
        contextPath: [],
        content: `Tell us about you.\n\n${question}`,
      }),
    ).toBe(true);
    expect(
      mayBeFormPage({
        parentId: null,
        contextPath: [],
        content: "A page someone shared, with no questions on it.",
      }),
    ).toBe(false);
  });

  it("asks for a sub-page of a collection, but not for one of its rows or a top-level page", () => {
    const study = { ...files, id: "study-db", title: "Sleep study" };
    expect(
      mayBeFormPage({
        parentId: "study-doc",
        contextPath: [study, files],
      }),
    ).toBe(true);
    expect(
      mayBeFormPage({
        parentId: "study-doc",
        databaseMembership: { databaseId: "study-db" },
        contextPath: [study],
      }),
    ).toBe(false);
    expect(
      mayBeFormPage({
        parentId: null,
        databaseMembership: { databaseId: "files-db" },
        contextPath: [files],
      }),
    ).toBe(false);
  });
});

describe("a form's page for someone only the page is shared with", () => {
  it("still shows its questions, read-only", async () => {
    const question = formQuestionBlockRaw("form-question-0", {
      propertyId: "email",
      required: true,
    });
    const shared: SharedContentFormPage = {
      pageDocumentId: "page",
      pageAvailable: true,
      canEdit: false,
      columns: form.columns,
      fill: {
        status: "ready",
        questions: [
          { key: "email", blockId: "form-question-0", required: true },
        ],
      },
      page: {
        title: "Intake",
        content: question,
        revision: "r1",
        canOpen: true,
      },
    };
    mocks.read = { form: shared };
    let seen: FormCanvasValue | null = null;
    function Probe() {
      seen = useFormCanvas();
      return null;
    }
    const container = document.createElement("div");
    const root = createRoot(container);
    await act(async () => {
      root.render(
        createElement(FormPageProvider, {
          document: {
            id: "page",
            parentId: null,
            contextPath: [],
            content: question,
            database: null,
          } as unknown as Document,
          canEdit: true,
          children: createElement(Probe),
        }),
      );
    });
    expect(seen).toMatchObject({ mode: "edit", canEdit: false, form: shared });
    expect(
      (seen as FormCanvasValue | null)?.columns.get("email"),
    ).toMatchObject({ name: "Email", status: "ready" });
    await act(async () => root.unmount());
  });
});
