// @vitest-environment happy-dom

import type { ContentDatabaseView } from "@shared/api";
import type { ContentFormPage } from "@shared/form-page-schemas";
import { act, useContext } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  let loadEditor = () => {};
  return {
    editorLoaded: new Promise<void>((resolve) => {
      loadEditor = resolve;
    }),
    loadEditor: () => loadEditor(),
    read: { current: undefined as unknown },
    submit: { mutateAsync: undefined as unknown },
    formViewMounts: 0,
  };
});

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/toolkit/app/blocks", () => ({
  BlockRegistryProvider: ({ children }: { children: React.ReactNode }) =>
    children,
}));
vi.mock("./FormPageProvider", () => ({
  mergeFormCanvasColumns: () => new Map(),
}));
vi.mock("../database/FormView", async () => {
  const { useEffect } = await import("react");
  return {
    DatabaseFormView: () => {
      useEffect(() => {
        mocks.formViewMounts += 1;
      }, []);
      return null;
    },
  };
});
vi.mock("@/blocks/contentBlockRegistry", () => ({
  contentBlockRegistry: {},
  createContentBlockRenderContext: vi.fn(() => ({})),
}));
vi.mock("@/hooks/use-content-database", () => ({
  useSubmitContentDatabaseForm: () => ({
    mutateAsync: mocks.submit.mutateAsync,
    isPending: false,
    error: null,
  }),
}));
vi.mock("@/hooks/use-content-form-page", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-content-form-page")>()),
  useContentFormPage: () => mocks.read.current,
  useCreateContentFormPage: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("../VisualEditor", async () => {
  await mocks.editorLoaded;
  const { FormCanvasContext } = await import("./form-canvas-context");
  return {
    VisualEditor: ({ content }: { content: string }) => {
      const fill = useContext(FormCanvasContext);
      if (fill?.mode !== "fill") return null;
      return (
        <>
          <p id="page-body">{content}</p>
          {[...fill.questions].map(([blockId, question]) => (
            <input
              key={blockId}
              data-block-id={blockId}
              id={`answer-${question.key}`}
              value={
                typeof fill.answers[question.key] === "string"
                  ? String(fill.answers[question.key])
                  : ""
              }
              onChange={(event) =>
                fill.setAnswer(question.key, event.target.value)
              }
            />
          ))}
        </>
      );
    },
  };
});

import {
  formPageFillBlocks,
  formPageQuestionBlocks,
} from "@shared/form-canvas";

import {
  collectCanvasAnswers,
  FormCanvasView,
  fillQuestionsByBlock,
} from "./FormCanvasView";

function formPage(
  viewId: string,
  questions: Array<{ key: string; blockId: string | null; required: boolean }>,
): ContentFormPage {
  return {
    databaseId: "study",
    viewId,
    viewName: viewId,
    databaseDocumentId: "study-doc",
    pageDocumentId: `page-${viewId}`,
    pageAvailable: true,
    canEdit: true,
    columns: [],
    fill: { status: "ready", questions },
    page: {
      title: "Intake",
      content: "Tell us how you slept.",
      revision: `body:1:${viewId}`,
      canOpen: true,
    },
  };
}

function loaded(form: ContentFormPage) {
  return {
    isLoading: false,
    isError: false,
    isFetching: false,
    data: { form },
    refetch: vi.fn(),
  };
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  mocks.submit.mutateAsync = vi.fn(async () => ({
    createdDocumentId: "row-1",
  }));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function show(viewId: string, canEdit = true) {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <FormCanvasView
          databaseId="study"
          databaseDocumentId="study-doc"
          databaseTitle="Study"
          view={
            { id: viewId, name: viewId, type: "form" } as ContentDatabaseView
          }
          properties={[]}
          canEdit={canEdit}
        />
      </MemoryRouter>,
    );
  });
}

function submitButton() {
  return [...container.querySelectorAll("button")].find(
    (button) => button.textContent === "database.formSubmit",
  );
}

function type(input: HTMLInputElement | null, text: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set?.call(input, text);
    input?.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("the Form view of a form's page", () => {
  it("keeps Submit off until the page's questions can be answered", async () => {
    mocks.read.current = loaded(
      formPage("a", [{ key: "email", blockId: "qa", required: true }]),
    );
    await show("a");
    expect(submitButton()?.disabled).toBe(true);

    await act(async () => {
      mocks.loadEditor();
      await mocks.editorLoaded;
      await vi.dynamicImportSettled();
    });
    expect(container.querySelector("#answer-email")).not.toBeNull();
    expect(submitButton()?.disabled).toBe(false);
  });

  it("never shows or sends one form's answers in another", async () => {
    mocks.read.current = loaded(
      formPage("a", [{ key: "email", blockId: "qa", required: false }]),
    );
    await show("a");
    type(container.querySelector("#answer-email"), "a@example.com");

    await show("b");
    expect(container.querySelector("#answer-email")).toBeNull();
    expect(submitButton()).toBeUndefined();

    mocks.read.current = loaded(
      formPage("b", [{ key: "email", blockId: "qb", required: false }]),
    );
    await show("b");
    expect(
      container.querySelector<HTMLInputElement>("#answer-email")?.value,
    ).toBe("");
    await act(async () => submitButton()?.click());
    expect(mocks.submit.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ viewId: "b", propertyValues: {} }),
    );
  });

  it("holds back an answer the engine requires", async () => {
    mocks.read.current = loaded(
      formPage("a", [{ key: "email", blockId: "qa", required: true }]),
    );
    await show("a");
    await act(async () => submitButton()?.click());
    expect(mocks.submit.mutateAsync).not.toHaveBeenCalled();
    expect(container.textContent).toContain("formCanvas.someAnswersNeedLook");
  });

  it("shows someone who can only view the collection the page it reads with the form", async () => {
    mocks.read.current = loaded({
      ...formPage("a", [{ key: "email", blockId: "qa", required: true }]),
      canEdit: false,
    });
    await show("a", false);
    await act(async () => {
      mocks.loadEditor();
      await mocks.editorLoaded;
      await vi.dynamicImportSettled();
    });

    expect(container.querySelector("h2")?.textContent).toBe("Intake");
    expect(container.querySelector("#page-body")?.textContent).toBe(
      "Tell us how you slept.",
    );
    expect(container.querySelector("#answer-email")).not.toBeNull();
    expect(container.querySelector('a[href="/page/page-a"]')).toBeNull();
    expect(submitButton()?.disabled).toBe(true);
    expect(container.textContent).toContain(
      "database.formEditorAccessRequired",
    );
  });

  it("offers Edit form only to an editor the page is shared with", async () => {
    const form = formPage("a", [
      { key: "email", blockId: "qa", required: true },
    ]);
    mocks.read.current = loaded(form);
    await show("a");
    expect(container.querySelector('a[href="/page/page-a"]')).not.toBeNull();
    expect(container.textContent).not.toContain("formCanvas.pageNotShared");

    mocks.read.current = loaded({
      ...form,
      page: form.page ? { ...form.page, canOpen: false } : null,
    });
    await show("a");
    expect(container.querySelector('a[href="/page/page-a"]')).toBeNull();
    expect(container.textContent).toContain("formCanvas.pageNotShared");
  });

  it("starts the older Form view afresh for each view without a page", async () => {
    mocks.formViewMounts = 0;
    mocks.read.current = loaded({ ...formPage("a", []), pageDocumentId: null });
    await show("a");
    mocks.read.current = loaded({ ...formPage("b", []), pageDocumentId: null });
    await show("b");
    expect(mocks.formViewMounts).toBe(2);
  });

  it("says when the page's questions can't be read, and can't be sent", async () => {
    mocks.read.current = loaded({
      ...formPage("a", []),
      fill: { status: "unavailable" },
    });
    await show("a");
    expect(container.textContent).toContain("formCanvas.cantAnswer");
    expect(submitButton()?.disabled).toBe(true);
  });

  it("asks and sends questions the page wrote without block ids", async () => {
    const form = formPage("a", [
      { key: "email", blockId: null, required: true },
      { key: "nights", blockId: null, required: false },
    ]);
    mocks.read.current = loaded({
      ...form,
      page: form.page
        ? {
            ...form.page,
            content: [
              "Tell us how you slept.",
              '<FormQuestion propertyId="email" required />',
              '<FormQuestion propertyId="nights" />',
            ].join("\n"),
          }
        : null,
    });
    await show("a");
    await act(async () => {
      mocks.loadEditor();
      await mocks.editorLoaded;
      await vi.dynamicImportSettled();
    });

    const rendered = formPageQuestionBlocks(
      container.querySelector("#page-body")?.textContent ?? "",
    ).map((block) => block.blockId);
    expect(new Set(rendered).size).toBe(2);
    expect(rendered).not.toContain("");
    expect(
      [...container.querySelectorAll<HTMLInputElement>("input")].map(
        (input) => input.dataset.blockId,
      ),
    ).toEqual(rendered);
    type(container.querySelector("#answer-email"), "p014@example.com");
    type(container.querySelector("#answer-nights"), "Six");
    await act(async () => submitButton()?.click());
    expect(mocks.submit.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        viewId: "a",
        propertyValues: { email: "p014@example.com", nights: "Six" },
      }),
    );
  });
});

describe("the Form view's answers", () => {
  it("sends only what the page asks, with its title apart", () => {
    const collected = collectCanvasAnswers(
      [
        { key: "name", required: true },
        { key: "email", required: true },
        { key: "nights", required: false },
      ],
      {
        name: "Participant 014",
        email: "p014@example.com",
        nights: [],
        notes: "left over from the Form view's own list",
      },
    );
    expect(collected).toEqual({
      missing: {},
      title: "Participant 014",
      propertyValues: { email: "p014@example.com" },
    });
  });

  it("asks a column at its first question, as answering the form does", () => {
    const collected = collectCanvasAnswers(
      [
        { key: "email", required: false },
        { key: "email", required: true },
        { key: "name", required: false },
      ],
      { email: "  " },
    );
    expect(collected.missing).toEqual({});
    expect(collected.title).toBeUndefined();
  });

  it("takes the engine's questions by block, and none it can't place", () => {
    expect(
      fillQuestionsByBlock(
        {
          status: "ready",
          questions: [{ key: "email", blockId: "q1", required: true }],
        },
        [],
      ),
    ).toEqual(new Map([["q1", { key: "email", required: true }]]));
    const noBlockId = {
      status: "ready" as const,
      questions: [{ key: "email", blockId: null, required: true }],
    };
    expect(fillQuestionsByBlock(noBlockId, [])).toBeNull();
    expect(
      fillQuestionsByBlock(noBlockId, [
        { blockId: "q1", given: true, propertyId: "email" },
      ]),
    ).toBeNull();
    expect(fillQuestionsByBlock({ status: "unavailable" }, [])).toBeNull();
  });

  it("takes none when two questions share a block", () => {
    expect(
      fillQuestionsByBlock(
        {
          status: "ready",
          questions: [
            { key: "email", blockId: "q1", required: false },
            { key: "nights", blockId: "q1", required: true },
          ],
        },
        [],
      ),
    ).toBeNull();
  });

  it("places a question with no block id at its column's first question", () => {
    const page = formPageFillBlocks(
      [
        '<FormQuestion id="form-question-at-1" propertyId="arm" />',
        '<FormQuestion propertyId="email" required />',
        '<FormQuestion propertyId="email" />',
      ].join("\n"),
    );
    const blockIds = page?.blocks.map((block) => block.blockId) ?? [];
    expect(new Set(blockIds).size).toBe(3);
    expect(blockIds[0]).toBe("form-question-at-1");
    expect(
      formPageQuestionBlocks(page?.content ?? "").map((block) => block.blockId),
    ).toEqual(blockIds);
    expect(
      fillQuestionsByBlock(
        {
          status: "ready",
          questions: [
            { key: "arm", blockId: "form-question-at-1", required: false },
            { key: "email", blockId: null, required: true },
          ],
        },
        page?.blocks ?? [],
      ),
    ).toEqual(
      new Map([
        ["form-question-at-1", { key: "arm", required: false }],
        [blockIds[1], { key: "email", required: true }],
      ]),
    );
  });

  it("keeps a page whose questions all have block ids as written", () => {
    const content = '<FormQuestion id="q1" propertyId="email" />';
    expect(formPageFillBlocks(content)).toEqual({
      content,
      blocks: [{ blockId: "q1", given: true, propertyId: "email" }],
    });
  });
});
