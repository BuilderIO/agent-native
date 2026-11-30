// @vitest-environment happy-dom

import type { ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FormCanvasContext } from "@/components/editor/form-canvas/form-canvas-context";

const TOKEN = "7lOaJGZs4hsYDuOMNjAYfh97PhpROTntF1LCJBPgwY0";

const mocks = vi.hoisted(() => ({
  sessionStatus: { current: "authenticated" as string },
  location: { current: undefined as unknown },
  unreadable: { current: null as string | null },
  onFormPage: { current: false },
  hosts: [] as Array<string | undefined>,
  queries: [] as Array<{ name: string; enabled: boolean | undefined }>,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (
    name: string,
    _params: unknown,
    options?: { enabled?: boolean },
  ) => {
    mocks.queries.push({ name, enabled: options?.enabled });
    return options?.enabled === false
      ? { data: undefined }
      : { data: mocks.location.current };
  },
  useSession: () => ({ status: mocks.sessionStatus.current }),
}));
vi.mock("@/components/editor/form-canvas/ShareFormPanel", () => ({
  ShareFormButton: ({ formName }: { formName?: string }) => (
    <button type="button" data-testid="share-form">
      {formName}
    </button>
  ),
}));
vi.mock("@/components/form-link/FormLinkPage", () => ({
  FormLinkInline: ({ children }: { children: ReactNode }) => (
    <div data-testid="inline">{children}</div>
  ),
  FormLinkNotice: ({
    message,
    detail,
  }: {
    message: string;
    detail?: string;
  }) => (
    <p data-testid="notice">
      {message}
      {detail ? ` ${detail}` : ""}
    </p>
  ),
  FormLinkView: ({
    token,
    layout,
    unreadable,
    controls,
    reserveEditSpace,
    host,
  }: {
    token: string;
    layout: string;
    unreadable: (code: string) => ReactNode;
    controls: ReactNode;
    reserveEditSpace: boolean;
    host?: { documentId: string; formPage: ReactNode };
  }) => {
    mocks.hosts.push(host?.documentId);
    return mocks.unreadable.current ? (
      unreadable(mocks.unreadable.current)
    ) : host && mocks.onFormPage.current ? (
      host.formPage
    ) : (
      <div
        data-testid="form"
        data-token={token}
        data-layout={layout}
        data-edit-space={String(reserveEditSpace)}
      >
        {controls}
      </div>
    );
  },
}));

const { ContentFormEdit, ContentFormRead } = await import("./ContentFormBlock");

let root: Root | null = null;
let host: HTMLDivElement;

beforeEach(() => {
  mocks.sessionStatus.current = "authenticated";
  mocks.location.current = undefined;
  mocks.unreadable.current = null;
  mocks.onFormPage.current = false;
  mocks.hosts.length = 0;
  mocks.queries.length = 0;
  host = document.createElement("div");
  document.body.append(host);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host.remove();
});

function render(node: ReactNode) {
  root = createRoot(host);
  act(() => root?.render(<MemoryRouter>{node}</MemoryRouter>));
}

function read(
  options: { canEdit?: boolean; documentId?: string; link?: string } = {},
) {
  return (
    <ContentFormRead
      blockId="content-form-1"
      data={{ link: options.link ?? TOKEN }}
      ctx={
        {
          dialect: "nfm",
          documentId: options.documentId ?? "project-page",
          canEdit: options.canEdit ?? false,
        } as never
      }
    />
  );
}

const location = {
  databaseId: "collection-1",
  databaseDocumentId: "collection-page-1",
  viewId: "intake",
  viewName: "Sleep study intake",
  canvasDocumentId: "form-page-1",
};

describe("a form on a page", () => {
  it("shows the form inline from its link, with no editor controls for a reader", () => {
    mocks.location.current = null;
    render(read());
    const form = host.querySelector("[data-testid=form]");
    expect(form?.getAttribute("data-token")).toBe(TOKEN);
    expect(form?.getAttribute("data-layout")).toBe("inline");
    expect(host.textContent).not.toContain("formInline.editForm");
    expect(host.querySelector("[data-testid=share-form]")).toBeNull();
  });

  it("asks where the form lives only for someone signed in", () => {
    mocks.sessionStatus.current = "unauthenticated";
    render(read());
    expect(mocks.queries).toContainEqual({
      name: "get-content-form-location",
      enabled: false,
    });
  });

  it("gives the collection's editors a way to edit and share the form", () => {
    mocks.location.current = location;
    render(read({ canEdit: true }));
    const edit = host.querySelector("a");
    expect(edit?.textContent).toBe("formInline.editForm");
    expect(edit?.getAttribute("href")).toBe("/page/form-page-1");
    expect(host.querySelector("[data-testid=share-form]")?.textContent).toBe(
      "Sleep study intake",
    );
    expect(
      host.querySelector("[data-testid=form]")?.getAttribute("data-edit-space"),
    ).toBe("true");
  });

  it("tells a page editor the link was replaced, and a reader only that it isn't here", () => {
    mocks.unreadable.current = "form_not_found";
    render(read({ canEdit: true }));
    expect(host.textContent).toBe(
      "formInline.linkReplaced formInline.linkReplacedDetail",
    );
    act(() => root?.unmount());
    root = null;
    render(read({ canEdit: false }));
    expect(host.textContent).toBe("formInline.unavailableHere");
  });

  it("says plainly when the form's Form view or collection is gone", () => {
    mocks.unreadable.current = "form_unavailable";
    render(read({ canEdit: true }));
    expect(host.textContent).toBe("formShare.unavailable");
  });

  it("won't show a form inside a form's page", () => {
    root = createRoot(host);
    act(() =>
      root?.render(
        <MemoryRouter>
          <FormCanvasContext.Provider value={{ mode: "edit" } as never}>
            {read({ canEdit: true })}
          </FormCanvasContext.Provider>
        </MemoryRouter>,
      ),
    );
    expect(host.textContent).toBe("formInline.onFormPage");
    expect(host.querySelector("[data-testid=form]")).toBeNull();
  });

  it("won't show a form on its own page to anyone, signed in or not, when the form's read says the page is its own", () => {
    mocks.sessionStatus.current = "unauthenticated";
    mocks.onFormPage.current = true;
    render(read({ canEdit: false, documentId: "form-page-1" }));
    expect(mocks.hosts).toContain("form-page-1");
    expect(host.textContent).toBe("formInline.onFormPage");
    expect(host.querySelector("[data-testid=form]")).toBeNull();
  });

  it("lets only the first copy of a form on a page be answered, and says so at the others", () => {
    const other = "Q9rS8tU7vW6xY5zA4bC3dE2fG1hJ0kLmNoPqRsTuVwX";
    function page(copies: Array<[string, string]>) {
      return (
        <>
          {copies.map(([key, link]) => (
            <div key={key} data-copy={key}>
              {read({ link })}
            </div>
          ))}
        </>
      );
    }
    render(
      page([
        ["first", TOKEN],
        ["other", other],
        ["second", TOKEN],
      ]),
    );
    const shown = () =>
      [...host.querySelectorAll("[data-copy]")].map((copy) =>
        copy.querySelector("[data-testid=form]")
          ? copy.querySelector("[data-testid=form]")?.getAttribute("data-token")
          : copy.textContent,
      );

    expect(shown()).toEqual([TOKEN, other, "formInline.alreadyOnPage"]);

    act(() =>
      root?.render(
        <MemoryRouter>
          {page([
            ["other", other],
            ["second", TOKEN],
          ])}
        </MemoryRouter>,
      ),
    );
    expect(shown()).toEqual([other, TOKEN]);
  });
});

describe("the form block's settings", () => {
  it("takes a pasted form link and keeps only its token", () => {
    const onChange = vi.fn();
    render(
      <ContentFormEdit
        blockId="content-form-1"
        data={{ link: "old-token-aaaaaaaaaaaaaaaaaaaa" }}
        onChange={onChange}
        editable
        ctx={{ dialect: "nfm" } as never}
      />,
    );
    const input = host.querySelector("input");
    if (!input) throw new Error("The settings have no link field.");
    const paste = new Event("paste", { bubbles: true, cancelable: true });
    Object.assign(paste, {
      clipboardData: {
        getData: () => `https://content.example/form/${TOKEN}`,
      },
    });
    act(() => {
      input.dispatchEvent(paste);
    });
    expect(onChange).toHaveBeenCalledWith({ link: TOKEN });
  });
});
