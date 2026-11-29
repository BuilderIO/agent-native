import type { ContentFormPage } from "@shared/form-page-schemas";
import { formQuestionBlockRaw } from "@shared/form-question-block";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-content-form-page", () => ({}));

import { mayBeFormPage, mergeFormCanvasColumns } from "./FormPageProvider";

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
