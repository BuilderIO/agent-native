import type { ContentFormPage } from "@shared/form-page-schemas";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-content-form-page", () => ({}));

import { mergeFormCanvasColumns } from "./FormPageProvider";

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
