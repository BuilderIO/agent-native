// @vitest-environment happy-dom
import type { GitHubFolderPreview } from "@shared/github-source";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  CreateGitHubCollectionResponse,
  GitHubFolderSyncSummary,
  LinkGitHubFolderResponse,
} from "@/hooks/use-github-folder";
import { documentQueryKey } from "@/lib/document-query";
import {
  openGitHubLinkDialog,
  type GitHubLinkDialogRequest,
} from "@/lib/github-link-dialog";
import { click, renderUi, typeInto } from "@/test-utils/render-ui";

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
};

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const calls = vi.hoisted(() => ({
  link: [] as Array<{ args: unknown; answer: Deferred<unknown> }>,
  create: [] as Array<{ args: unknown; answer: Deferred<unknown> }>,
}));
const connection = vi.hoisted(() => ({
  isPending: false,
  data: { connected: true } as { connected: boolean | null } | undefined,
}));
const toasts = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));
const oauth = vi.hoisted(() => ({ start: vi.fn() }));
const navigate = vi.hoisted(() => vi.fn());
const refreshes = vi.hoisted(() => ({ refresh: vi.fn() }));
const renames = vi.hoisted(() => ({
  rename: vi.fn((_args: { id: string; title: string }) => Promise.resolve({})),
}));

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/core/client/integrations", () => ({
  startWorkspaceProviderOAuth: oauth.start,
}));
vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  useNavigate: () => navigate,
}));
vi.mock("@/hooks/use-documents", () => ({
  startPageOpenDocumentReads: vi.fn(),
  useUpdateDocument: () => ({ mutateAsync: renames.rename }),
}));
vi.mock("@/hooks/use-github-folder", () => {
  function mutation(list: typeof calls.link) {
    return {
      mutateAsync: (args: unknown) => {
        const answer = deferred<unknown>();
        list.push({ args, answer });
        return answer.promise;
      },
    };
  }
  return {
    useLinkGitHubFolder: () => mutation(calls.link),
    useCreateGitHubCollection: () => mutation(calls.create),
    useGitHubConnection: () => connection,
    useRefreshAfterGitHubFolder: () => refreshes.refresh,
  };
});
vi.mock("sonner", () => ({ toast: toasts.toast }));

import { GitHubLinkDialog, GitHubLinkDialogHost } from "./GitHubLinkDialog";

const FOLDER_URL = "https://github.com/acme/handbook/tree/main/docs";

const preview: GitHubFolderPreview = {
  location: { owner: "acme", repo: "handbook", branch: "main", path: "docs" },
  label: "acme/handbook/docs",
  folderUrl: FOLDER_URL,
  commitSha: "65b1d83c0ffee00000000000000000000000000",
  markdownFiles: 4,
  skipped: [
    { path: "demo.mdx", reason: "mdx" },
    { path: "huge.md", reason: "too-large" },
  ],
  fields: [
    { key: "status", type: "select", examples: ["Draft", "Draft", "Live"] },
    { key: "published", type: "date", examples: ["2026-09-01"] },
    { key: "featured", type: "checkbox", examples: ["true"] },
  ],
  sample: [
    { path: "faq.md", title: "FAQ" },
    { path: "guides/getting-started.md", title: "Getting started" },
    { path: "guides/style.md", title: "Style" },
    { path: "api.md", title: "API reference" },
  ],
  sampledFiles: 4,
  images: 1,
  storageReady: false,
};

const synced: GitHubFolderSyncSummary = {
  state: "synced",
  commitSha: preview.commitSha,
  created: 4,
  updated: 0,
  renamed: 0,
  trashed: 0,
  remaining: 0,
  problem: null,
};

function dryRun(
  overrides: Partial<Extract<LinkGitHubFolderResponse, { dryRun: true }>> = {},
): LinkGitHubFolderResponse {
  return {
    dryRun: true,
    database: {} as LinkGitHubFolderResponse["database"],
    preview,
    bot: { status: "not-set-up" },
    modes: ["view_only"],
    canLink: true,
    blocked: null,
    blockedReason: null,
    summary: "",
    ...overrides,
  };
}

function button(name: string) {
  const match = Array.from(document.querySelectorAll("button")).find(
    (candidate) => candidate.textContent?.trim() === name,
  );
  if (!match) throw new Error(`No "${name}" button`);
  return match;
}

function queryButton(name: string) {
  return (
    Array.from(document.querySelectorAll("button")).find(
      (candidate) => candidate.textContent?.trim() === name,
    ) ?? null
  );
}

function radio(value: string) {
  const match = document.querySelector<HTMLButtonElement>(
    `[role="radio"][value="${value}"]`,
  );
  if (!match) throw new Error(`No "${value}" choice`);
  return match;
}

function urlInput() {
  const input = document.querySelector<HTMLInputElement>("#github-folder-url");
  if (!input) throw new Error("No folder link input");
  return input;
}

function summaryText() {
  return (
    document.querySelector("[data-github-folder-preview]")?.textContent ?? ""
  );
}

/** The preview's headings, and the items listed under each, in order. */
function summaryLists() {
  const summary = document.querySelector("[data-github-folder-preview]");
  return Array.from(summary?.querySelectorAll("section") ?? [], (section) => ({
    heading: section.querySelector("h3")?.textContent ?? "",
    items: Array.from(
      section.querySelectorAll("li"),
      (item) => item.textContent ?? "",
    ),
  }));
}

async function answer<T>(
  call: { answer: Deferred<unknown> } | undefined,
  value: T,
) {
  if (!call) throw new Error("No call to answer");
  await act(async () => {
    call.answer.resolve(value);
    await call.answer.promise;
  });
}

async function fail(
  call: { answer: Deferred<unknown> } | undefined,
  error: unknown,
) {
  if (!call) throw new Error("No call to fail");
  await act(async () => {
    call.answer.reject(error);
    await call.answer.promise.catch(() => undefined);
  });
}

function last<T>(items: readonly T[], what: string): T {
  const item = items[items.length - 1];
  if (item === undefined) throw new Error(`No ${what} call`);
  return item;
}

function lastLink() {
  return last(calls.link, "link");
}

function lastCreate() {
  return last(calls.create, "create");
}

async function checkFolder(response: LinkGitHubFolderResponse = dryRun()) {
  await typeInto(urlInput(), FOLDER_URL);
  await click(button("Check folder"));
  await answer(lastLink(), response);
}

const collectionRequest: GitHubLinkDialogRequest = {
  target: {
    kind: "collection",
    databaseId: "database-1",
    documentId: "doc-1",
    spaceId: "space-1",
    parentId: "parent-1",
  },
};

describe("GitHub link dialog", () => {
  const onOpenChange = vi.fn();

  beforeEach(() => {
    calls.link.length = 0;
    calls.create.length = 0;
    connection.isPending = false;
    connection.data = { connected: true };
    onOpenChange.mockReset();
    oauth.start.mockReset();
    navigate.mockReset();
    renames.rename.mockClear();
    refreshes.refresh.mockClear();
    toasts.toast.success.mockReset();
    toasts.toast.error.mockReset();
  });

  function renderDialog(request: GitHubLinkDialogRequest = collectionRequest) {
    renderUi(
      <MemoryRouter initialEntries={["/page/doc-1"]}>
        <GitHubLinkDialog request={request} open onOpenChange={onOpenChange} />
      </MemoryRouter>,
    );
  }

  it("asks to connect GitHub before any typing, and comes back to the dialog", async () => {
    connection.data = { connected: false };
    renderDialog();
    expect(document.querySelector("#github-folder-url")).toBe(null);
    expect(document.body.textContent).toContain(
      "Connect your GitHub account so Content can read your folders.",
    );

    await click(button("Connect GitHub"));
    const [provider, options] = oauth.start.mock.calls[0] ?? [];
    expect(provider).toBe("github");
    expect(options).toMatchObject({ appId: "content", scope: "user" });
    const returnTo = new URL(options.returnPath, "https://content.test");
    expect(returnTo.searchParams.get("githubLink")).toBe("collection");
    expect(returnTo.searchParams.get("githubId")).toBe("database-1");
    expect(returnTo.searchParams.get("githubPage")).toBe("doc-1");
  });

  it("says it's checking the connection before showing the link field", () => {
    connection.isPending = true;
    connection.data = undefined;
    renderDialog();
    expect(document.body.textContent).toContain(
      "Checking your GitHub connection…",
    );
    expect(document.querySelector("#github-folder-url")).toBe(null);
  });

  it("turns a file link into its folder, without calling GitHub first", async () => {
    renderDialog();
    await typeInto(
      urlInput(),
      "https://github.com/acme/handbook/blob/main/docs/faq.md",
    );
    await click(button("Check folder"));
    expect(calls.link).toHaveLength(0);
    expect(document.body.textContent).toContain("That’s a link to one file.");

    await click(button("Use the “docs” folder"));
    expect(urlInput().value).toBe(FOLDER_URL);
    expect(lastLink().args).toEqual({
      databaseId: "database-1",
      url: FOLDER_URL,
      dryRun: true,
    });
  });

  it("sums the folder up as its place, a few pages and its columns, with the rest behind Show details", async () => {
    renderDialog();
    await checkFolder();

    const folder = document.querySelector<HTMLAnchorElement>(
      "[data-github-folder-preview] a",
    );
    expect(folder?.getAttribute("href")).toBe(FOLDER_URL);
    expect(folder?.textContent).toBe("docsacme/handbookmain");
    expect(summaryLists()).toEqual([
      {
        heading: "4 pages",
        items: ["FAQ", "Getting started", "Style", "1 more"],
      },
      { heading: "3 columns", items: ["status", "published", "featured"] },
    ]);
    const text = summaryText();
    expect(text).toContain("2 files won’t show yet.");
    expect(text).toContain(
      "Pictures in these files won’t show until a workspace admin sets up file storage.",
    );
    expect(text).not.toContain("editor.propertyTypes");
    expect(button("Link 4 pages").disabled).toBe(false);

    await click(button("Show details"));
    const details =
      document.querySelector("[data-github-folder-details]")?.textContent ?? "";
    expect(details).toContain("FAQfaq.md");
    expect(details).toContain("publishededitor.propertyTypes.dateSep 1, 2026");
    expect(details).toContain("featurededitor.propertyTypes.checkboxYes");
    expect(details).toContain("demo.mdxUses MDX, which Content can’t show yet");
    expect(details).toContain("Branch main · version 65b1d83");
    expect(details).not.toContain("Read from");
  });

  it("calls the page count a ceiling when only some files were read", async () => {
    renderDialog();
    await checkFolder(
      dryRun({ preview: { ...preview, markdownFiles: 300, sampledFiles: 25 } }),
    );
    expect(summaryLists()[0]).toEqual({
      heading: "Up to 300 pages",
      items: ["FAQ", "Getting started", "Style", "297 more"],
    });
    expect(button("Link up to 300 pages").disabled).toBe(false);
    await click(button("Show details"));
    expect(summaryText()).toContain(
      "Read from the first 25 of 300 files. Others can add columns.",
    );
  });

  it("shows the first columns and counts the rest", async () => {
    renderDialog();
    await checkFolder(
      dryRun({
        preview: {
          ...preview,
          fields: Array.from({ length: 10 }, (_, index) => ({
            key: `field${index + 1}`,
            type: "text" as const,
            examples: [],
          })),
        },
      }),
    );
    expect(summaryLists()[1]).toEqual({
      heading: "10 columns",
      items: [
        "field1",
        "field2",
        "field3",
        "field4",
        "field5",
        "field6",
        "field7",
        "field8",
        "2 more",
      ],
    });
  });

  it("links the checked folder, says so, and closes", async () => {
    renderDialog();
    await checkFolder();

    await click(button("Link 4 pages"));
    expect(lastLink().args).toEqual({
      databaseId: "database-1",
      url: FOLDER_URL,
      mode: "view_only",
    });
    expect(document.body.textContent).toContain(
      "Bringing in 4 pages from GitHub…",
    );
    expect(queryButton("Close")).toBe(null);
    await answer(lastLink(), {
      dryRun: false,
      database: {} as LinkGitHubFolderResponse["database"],
      preview,
      source: null,
      summary: "",
      sync: synced,
    } satisfies LinkGitHubFolderResponse);
    expect(toasts.toast.success).toHaveBeenCalledWith(
      "Linked. 4 pages from docs are here.",
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it.each([
    { title: "", renamed: true },
    { title: "editor.untitledDatabase", renamed: true },
    { title: "Team handbook", renamed: false },
  ])(
    "names an untitled collection after the folder it links ($title)",
    async ({ title, renamed }) => {
      const queryClient = new QueryClient();
      queryClient.setQueryData(documentQueryKey("doc-1"), {
        id: "doc-1",
        title,
      });
      renderUi(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={["/page/doc-1"]}>
            <GitHubLinkDialog
              request={collectionRequest}
              open
              onOpenChange={onOpenChange}
            />
          </MemoryRouter>
        </QueryClientProvider>,
      );
      await checkFolder();
      await click(button("Link 4 pages"));
      await answer(lastLink(), {
        dryRun: false,
        database: {} as LinkGitHubFolderResponse["database"],
        preview,
        source: null,
        summary: "",
        sync: synced,
      } satisfies LinkGitHubFolderResponse);
      expect(renames.rename.mock.calls).toEqual(
        renamed ? [[{ id: "doc-1", title: "docs" }]] : [],
      );
      // A rename cancels the link's refresh, so the rows refresh after it.
      expect(refreshes.refresh.mock.calls).toEqual(
        renamed ? [["link-github-folder"]] : [],
      );
    },
  );

  it("says when a folder linked but its pages couldn't come in yet", async () => {
    renderDialog();
    await checkFolder();
    await click(button("Link 4 pages"));
    await answer(lastLink(), {
      dryRun: false,
      database: {} as LinkGitHubFolderResponse["database"],
      preview,
      source: null,
      summary: "",
      sync: {
        ...synced,
        state: "error",
        created: 0,
        problem: { code: "folder_not_found", message: "Gone." },
      },
    } satisfies LinkGitHubFolderResponse);
    expect(toasts.toast.success).not.toHaveBeenCalled();
    expect(toasts.toast.error).toHaveBeenCalledWith(
      "Linked docs, but couldn’t bring pages in yet.",
      {
        description:
          "Stopped updating: the “docs” folder is gone from that branch.",
      },
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("names what was typed when the folder can't be found", async () => {
    renderDialog();
    await typeInto(
      urlInput(),
      "https://github.com/acme/handbook/tree/main/dcos",
    );
    await click(button("Check folder"));
    await fail(
      lastLink(),
      Object.assign(new Error("Not found"), {
        errorCode: "GITHUB_FOLDER_NOT_FOUND",
      }),
    );
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      "There’s no folder called “dcos” in handbook. Check the link.",
    );
  });

  it.each(["connection_required", "GITHUB_CONNECTION"])(
    "switches to the connect step when a check fails with %s",
    async (errorCode) => {
      renderDialog();
      await typeInto(urlInput(), FOLDER_URL);
      await click(button("Check folder"));
      await fail(
        lastLink(),
        Object.assign(new Error("Connect GitHub"), { errorCode }),
      );
      expect(document.querySelector("[data-github-connect-step]")).not.toBe(
        null,
      );
      await click(button("Connect GitHub"));
      const returnTo = new URL(
        oauth.start.mock.calls[0]?.[1].returnPath,
        "https://content.test",
      );
      expect(returnTo.searchParams.get("githubUrl")).toBe(FOLDER_URL);
    },
  );

  it("offers a new collection when this one can't take the folder", async () => {
    renderDialog();
    await checkFolder(
      dryRun({ canLink: false, blockedReason: "collection-has-rows" }),
    );
    expect(summaryText()).toContain(
      "This collection has pages now, so a GitHub folder can’t fill it.",
    );
    expect(button("Check folder").disabled).toBe(true);

    await click(button("New collection from GitHub"));
    expect(document.body.textContent).toContain(
      "New collection from a GitHub folder",
    );
    expect(lastCreate().args).toEqual({
      url: FOLDER_URL,
      spaceId: "space-1",
      parentId: "parent-1",
      dryRun: true,
    });
  });

  it("leaves the editing choice out where no GitHub bot is set up", async () => {
    renderDialog();
    await checkFolder();
    expect(document.querySelector("[data-github-mode-choice]")).toBe(null);
  });

  it("links for review before write-back by default when the bot is on the repository", async () => {
    renderDialog();
    await checkFolder(
      dryRun({ bot: { status: "ready" }, modes: ["view_only", "review"] }),
    );
    const choice = document.querySelector("[data-github-mode-choice]");
    expect(choice?.textContent).toContain("View only");
    expect(choice?.textContent).toContain("Review before write-back");
    expect(choice?.textContent).toContain(
      "People edit pages here. Content's GitHub bot proposes their edits in a pull request, and each push merges with them.",
    );
    expect(radio("review").getAttribute("aria-checked")).toBe("true");

    await click(button("Link 4 pages"));
    expect(lastLink().args).toEqual({
      databaseId: "database-1",
      url: FOLDER_URL,
      mode: "review",
    });
  });

  it("starts each folder's check at its default mode", async () => {
    renderDialog();
    const editable = dryRun({
      bot: { status: "ready" },
      modes: ["view_only", "review"],
    });
    await checkFolder(editable);
    await click(radio("view_only"));
    expect(radio("view_only").getAttribute("aria-checked")).toBe("true");

    await typeInto(urlInput(), `${FOLDER_URL}/guides`);
    await click(button("Check folder"));
    await answer(lastLink(), editable);
    expect(radio("review").getAttribute("aria-checked")).toBe("true");
    expect(radio("view_only").getAttribute("aria-checked")).toBe("false");
  });

  it("keeps view only when the person picks it", async () => {
    renderDialog();
    await checkFolder(
      dryRun({ bot: { status: "ready" }, modes: ["view_only", "review"] }),
    );
    await click(radio("view_only"));

    await click(button("Link 4 pages"));
    expect(lastLink().args).toEqual({
      databaseId: "database-1",
      url: FOLDER_URL,
      mode: "view_only",
    });
  });

  it("checks the bot again when it stops a link for editing", async () => {
    renderDialog();
    await checkFolder(
      dryRun({ bot: { status: "ready" }, modes: ["view_only", "review"] }),
    );
    await click(radio("review"));
    await click(button("Link 4 pages"));
    const checksBefore = calls.link.length;
    await fail(
      lastLink(),
      Object.assign(
        new Error("Content's GitHub bot isn't on this repository yet."),
        {
          errorCode: "GITHUB_BOT_NOT_INSTALLED",
        },
      ),
    );
    expect(calls.link.length).toBe(checksBefore + 1);
    expect(lastLink().args).toEqual({
      databaseId: "database-1",
      url: FOLDER_URL,
      dryRun: true,
    });
    await answer(
      lastLink(),
      dryRun({
        bot: {
          status: "not-installed",
          installUrl: "https://github.com/apps/content/installations/new",
        },
        modes: ["view_only"],
      }),
    );
    expect(radio("view_only").getAttribute("aria-checked")).toBe("true");
    expect(
      document.querySelector('[data-github-bot="not-installed"]')?.textContent,
    ).toContain("needs Content's GitHub bot on this repository");
  });

  it("keeps review before write-back when the bot is ready again after a refused link", async () => {
    renderDialog();
    await checkFolder(
      dryRun({ bot: { status: "ready" }, modes: ["view_only", "review"] }),
    );
    await click(radio("review"));
    await click(button("Link 4 pages"));
    await fail(
      lastLink(),
      Object.assign(new Error("GitHub didn't answer."), {
        errorCode: "GITHUB_BOT_UNREACHABLE",
      }),
    );
    await answer(
      lastLink(),
      dryRun({ bot: { status: "ready" }, modes: ["view_only", "review"] }),
    );
    expect(radio("review").getAttribute("aria-checked")).toBe("true");
  });

  it("links to the bot's install page and checks again on return", async () => {
    renderDialog();
    await checkFolder(
      dryRun({
        bot: {
          status: "not-installed",
          installUrl: "https://github.com/apps/content/installations/new",
        },
        modes: ["view_only"],
      }),
    );
    expect(radio("review").disabled).toBe(true);
    const install = Array.from(document.querySelectorAll("a")).find((anchor) =>
      anchor.textContent.includes("Install the bot on GitHub"),
    );
    expect(install?.getAttribute("href")).toBe(
      "https://github.com/apps/content/installations/new",
    );
    expect(install?.getAttribute("target")).toBe("_blank");

    const checksBefore = calls.link.length;
    await act(async () => {
      install?.addEventListener("click", (event) => event.preventDefault(), {
        once: true,
      });
      install?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(calls.link.length).toBe(checksBefore + 1);
    expect(lastLink().args).toEqual({
      databaseId: "database-1",
      url: FOLDER_URL,
      dryRun: true,
    });
    await answer(
      lastLink(),
      dryRun({ bot: { status: "ready" }, modes: ["view_only", "review"] }),
    );
    expect(radio("review").disabled).toBe(false);
  });

  it("checks the bot again when asked", async () => {
    renderDialog();
    await checkFolder(
      dryRun({ bot: { status: "unreachable" }, modes: ["view_only"] }),
    );
    expect(
      document.querySelector('[data-github-bot="unreachable"]')?.textContent,
    ).toContain("Couldn't check Content's GitHub bot");
    await click(button("Check again"));
    expect(lastLink().args).toEqual({
      databaseId: "database-1",
      url: FOLDER_URL,
      dryRun: true,
    });
  });

  it("checks a pasted link right away", async () => {
    renderDialog();
    const input = urlInput();
    await act(async () => {
      const event = new Event("paste", { bubbles: true, cancelable: true });
      Object.assign(event, {
        clipboardData: { getData: () => `  ${FOLDER_URL} ` },
      });
      input.dispatchEvent(event);
    });
    expect(input.value).toBe(FOLDER_URL);
    expect(lastLink().args).toEqual({
      databaseId: "database-1",
      url: FOLDER_URL,
      dryRun: true,
    });
  });

  it("drops a check that answers after the link changed", async () => {
    renderDialog();
    await typeInto(urlInput(), FOLDER_URL);
    await click(button("Check folder"));
    const stale = lastLink();
    await typeInto(urlInput(), `${FOLDER_URL}/guides`);
    await answer(stale, dryRun());
    expect(document.querySelector("[data-github-folder-preview]")).toBe(null);
    expect(button("Check folder").disabled).toBe(false);
  });

  it("makes a new collection from the folder and opens it", async () => {
    renderDialog({
      target: { kind: "new", spaceId: "space-1", parentId: null },
    });
    expect(document.body.textContent).toContain(
      "Content makes a collection named after the folder.",
    );
    await typeInto(urlInput(), FOLDER_URL);
    await click(button("Check folder"));
    await answer(lastCreate(), {
      dryRun: true,
      preview,
      title: "docs",
      bot: { status: "not-set-up" },
      modes: ["view_only"],
      summary: "",
    } satisfies CreateGitHubCollectionResponse);

    await click(button("Link 4 pages"));
    expect(lastCreate().args).toEqual({
      url: FOLDER_URL,
      spaceId: "space-1",
      parentId: null,
      mode: "view_only",
    });
    await answer(lastCreate(), {
      dryRun: false,
      database: {
        documentId: "new-doc",
      } as Extract<
        CreateGitHubCollectionResponse,
        { dryRun: false }
      >["database"],
      preview,
      title: "docs",
      source: null,
      summary: "",
      sync: synced,
    } satisfies CreateGitHubCollectionResponse);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(navigate).toHaveBeenCalledWith("/page/new-doc");
  });
});

describe("GitHub link dialog host", () => {
  beforeEach(() => {
    calls.link.length = 0;
    connection.isPending = false;
    connection.data = { connected: true };
    navigate.mockReset();
  });

  it("opens when asked from anywhere in the app", async () => {
    renderUi(
      <MemoryRouter initialEntries={["/page/doc-1"]}>
        <GitHubLinkDialogHost />
      </MemoryRouter>,
    );
    expect(document.querySelector("#github-folder-url")).toBe(null);
    await act(async () => openGitHubLinkDialog(collectionRequest));
    expect(document.querySelector("#github-folder-url")).not.toBe(null);
  });

  it("reopens after GitHub's sign-in, checks the carried link, and tidies the address", async () => {
    const search = new URLSearchParams({
      view: "table",
      githubLink: "collection",
      githubId: "database-1",
      githubPage: "doc-1",
      githubUrl: FOLDER_URL,
    });
    renderUi(
      <MemoryRouter initialEntries={[`/page/doc-1?${search.toString()}`]}>
        <GitHubLinkDialogHost />
      </MemoryRouter>,
    );
    await act(async () => undefined);
    expect(urlInput().value).toBe(FOLDER_URL);
    expect(lastLink().args).toEqual({
      databaseId: "database-1",
      url: FOLDER_URL,
      dryRun: true,
    });
    expect(navigate).toHaveBeenCalledWith(
      { pathname: "/page/doc-1", search: "?view=table", hash: "" },
      { replace: true },
    );
  });
});
