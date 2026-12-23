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
    action,
  }: {
    message: string;
    detail?: string;
    action?: ReactNode;
  }) => (
    <div>
      <p data-testid="notice">
        {message}
        {detail ? ` ${detail}` : ""}
      </p>
      {action}
    </div>
  ),
  FormLinkView: ({
    token,
    layout,
    unreadable,
    controls,
    reserveEditSpace,
    host,
    laterCopy,
  }: {
    token: string;
    layout: string;
    unreadable: (code: string) => ReactNode;
    controls: ReactNode;
    reserveEditSpace: boolean;
    host?: { documentId: string; formPage: ReactNode };
    laterCopy?: ReactNode;
  }) => {
    mocks.hosts.push(host?.documentId);
    return mocks.unreadable.current ? (
      unreadable(mocks.unreadable.current)
    ) : host && mocks.onFormPage.current ? (
      host.formPage
    ) : laterCopy ? (
      laterCopy
    ) : (
      <div
        data-testid="form"
        data-token={token}
        data-layout={layout}
        data-edit-space={String(reserveEditSpace)}
      >
        <div data-form-question="name">
          <input data-testid="field" />
        </div>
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

function copiesOnPage(copies: Array<[string, string]>) {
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

function copyNamed(name: string): Element {
  const copy = host.querySelector(`[data-copy=${name}]`);
  if (!copy) throw new Error(`No copy named ${name} is on the page.`);
  return copy;
}

function shownCopies() {
  return [...host.querySelectorAll("[data-copy]")].map((copy) =>
    copy.querySelector("[data-testid=form]")
      ? copy.querySelector("[data-testid=form]")?.getAttribute("data-token")
      : copy.querySelector("[data-testid=notice]")?.textContent,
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
    render(
      copiesOnPage([
        ["first", TOKEN],
        ["other", other],
        ["second", TOKEN],
      ]),
    );

    expect(shownCopies()).toEqual([TOKEN, other, "formInline.alreadyOnPage"]);

    act(() =>
      root?.render(
        <MemoryRouter>
          {copiesOnPage([
            ["other", other],
            ["second", TOKEN],
          ])}
        </MemoryRouter>,
      ),
    );
    expect(shownCopies()).toEqual([other, TOKEN]);
  });

  it("hands answering to whichever copy is first after the page's blocks move", async () => {
    render(
      copiesOnPage([
        ["first", TOKEN],
        ["second", TOKEN],
      ]),
    );
    const first = copyNamed("first");
    const second = copyNamed("second");
    expect(shownCopies()).toEqual([TOKEN, "formInline.alreadyOnPage"]);

    await act(async () => {
      const delivered = new Promise<void>((done) => {
        const watch = new MutationObserver(() => {
          watch.disconnect();
          done();
        });
        watch.observe(document.body, { childList: true, subtree: true });
      });
      host.insertBefore(second, first);
      await delivered;
    });

    expect(shownCopies()).toEqual([TOKEN, "formInline.alreadyOnPage"]);
    expect(second.querySelector("[data-testid=form]")).not.toBeNull();
    expect(first.querySelector("[data-testid=form]")).toBeNull();
  });

  it("takes a later copy's reader to the first copy and its first question, scrolling only the page", () => {
    render(
      <div data-testid="app-layout">
        <div data-testid="page-scroller">
          {copiesOnPage([
            ["first", TOKEN],
            ["second", TOKEN],
          ])}
        </div>
      </div>,
    );
    const layout = host.querySelector<HTMLElement>("[data-testid=app-layout]");
    const scroller = host.querySelector<HTMLElement>(
      "[data-testid=page-scroller]",
    );
    const firstCopy = host.querySelector<HTMLElement>(
      "[data-copy=first] [data-content-form-copy]",
    );
    if (!layout || !scroller || !firstCopy) {
      throw new Error("The page didn't draw.");
    }
    layout.style.overflow = "hidden";
    scroller.style.overflowY = "auto";
    Object.defineProperties(scroller, {
      scrollHeight: { value: 6000 },
      clientHeight: { value: 800 },
      scrollTop: { value: 2000 },
    });
    scroller.getBoundingClientRect = () =>
      ({ top: 50, height: 800 }) as DOMRect;
    firstCopy.getBoundingClientRect = () =>
      ({ top: -900, height: 300 }) as DOMRect;
    const pageScrolled = vi.fn();
    scroller.scrollTo = pageScrolled as never;
    const everyBoxScrolled = vi.fn();
    firstCopy.scrollIntoView = everyBoxScrolled;
    const windowScrolled = vi
      .spyOn(window, "scrollTo")
      .mockImplementation(() => {});

    act(() => {
      [...host.querySelectorAll("[data-copy=second] button")]
        .find((button) => button.textContent === "formInline.goToForm")
        ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(pageScrolled).toHaveBeenCalledWith({ top: 800 });
    expect(everyBoxScrolled).not.toHaveBeenCalled();
    expect(windowScrolled).not.toHaveBeenCalled();
    windowScrolled.mockRestore();
    expect(document.activeElement).toBe(
      firstCopy.querySelector("[data-testid=field]"),
    );
  });

  it("shows every copy the notice the first copy shows when the form can't be shown, with no Go to the form", () => {
    mocks.unreadable.current = "form_not_found";
    render(
      <>
        <div data-copy="first">{read({ canEdit: true })}</div>
        <div data-copy="second">{read({ canEdit: true })}</div>
      </>,
    );

    expect(shownCopies()).toEqual([
      "formInline.linkReplaced formInline.linkReplacedDetail",
      "formInline.linkReplaced formInline.linkReplacedDetail",
    ]);
    expect(host.textContent).not.toContain("formInline.goToForm");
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
