// @vitest-environment happy-dom

import type { Document } from "@shared/api";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const server = vi.hoisted(() => ({
  calls: [] as string[],
  respond: (_name: string): Promise<unknown> =>
    Promise.reject(new Error("No answer was set up for this action.")),
}));

vi.mock("@agent-native/core/client/hooks", () => {
  const callAction = (name: string) => {
    server.calls.push(name);
    return server.respond(name);
  };
  return {
    callAction,
    getBrowserTabId: () => "tab-1",
    useDbSync: vi.fn(),
    // Mirrors core: the options run around the action call.
    useActionMutation: (name: string, options: object = {}) =>
      useMutation({ ...options, mutationFn: () => callAction(name) }),
    // Mirrors core: the action name and params are the query key.
    useActionQuery: (name: string, params: unknown, options: object) =>
      useQuery({
        queryKey: ["action", name, params],
        queryFn: () => callAction(name),
        ...options,
      }),
  };
});
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

import {
  documentQueryKey,
  LIST_DOCUMENTS_QUERY_KEY,
  useDocument,
  useUpdateDocument,
} from "./use-documents";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const reads = () => server.calls.filter((name) => name === "get-document");

const opened: Document = {
  id: "doc-1",
  parentId: null,
  position: 0,
  title: "Plan",
  content: "Words before the agent",
  icon: null,
  isFavorite: false,
  hideFromSearch: false,
  visibility: "private",
  createdAt: "2026-10-17T00:00:00.000Z",
  updatedAt: "2026-10-17T00:00:01.000Z",
  revision: "body:1:sha256:before",
  bodyRevision: 1,
  contentHash: "sha256:before",
};
const agentEdited: Document = {
  ...opened,
  content: "Words the agent wrote",
  updatedAt: "2026-10-17T00:00:02.000Z",
  revision: "body:2:sha256:agent",
  bodyRevision: 2,
  contentHash: "sha256:agent",
};

describe("the cached page after a save", () => {
  let queryClient: QueryClient;
  let container: HTMLDivElement;
  let root: Root;
  let save: ReturnType<typeof useUpdateDocument>["mutateAsync"];
  const cached = () =>
    queryClient.getQueryData<Document>(documentQueryKey("doc-1"));

  function Editor() {
    useDocument("doc-1");
    save = useUpdateDocument().mutateAsync;
    return null;
  }

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    server.calls = [];
    server.respond = () => Promise.resolve(opened);
    queryClient = new QueryClient();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(Editor),
        ),
      );
    });
    await vi.waitFor(() => expect(cached()).toEqual(opened));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    queryClient.clear();
  });

  it("keeps the cached body with its own revision until a read brings the newer body", async () => {
    const pairs = new Set<string>();
    const unsubscribe = queryClient.getQueryCache().subscribe(() => {
      const page = cached();
      if (page)
        pairs.add(`${page.content} | ${page.revision} | ${page.updatedAt}`);
    });
    const reread = deferred<Document>();
    server.respond = (name) =>
      name === "update-document"
        ? Promise.resolve({
            ...agentEdited,
            title: "Renamed",
            urlPath: "/page/doc-1",
            softDeletedDatabaseIds: [],
          })
        : reread.promise;

    try {
      await act(async () => {
        await save({ id: "doc-1", title: "Renamed" });
      });

      expect(cached()).toMatchObject({
        title: "Renamed",
        content: opened.content,
        revision: opened.revision,
        bodyRevision: opened.bodyRevision,
        contentHash: opened.contentHash,
        updatedAt: opened.updatedAt,
      });
      await vi.waitFor(() => expect(reads()).toHaveLength(2));

      await act(async () =>
        reread.resolve({ ...agentEdited, title: "Renamed" }),
      );

      await vi.waitFor(() =>
        expect(cached()).toEqual({ ...agentEdited, title: "Renamed" }),
      );
      expect([...pairs].sort()).toEqual(
        [
          `${opened.content} | ${opened.revision} | ${opened.updatedAt}`,
          `${agentEdited.content} | ${agentEdited.revision} | ${agentEdited.updatedAt}`,
        ].sort(),
      );
    } finally {
      unsubscribe();
    }
  });

  it("reads again when a read from before the saved body is still out", async () => {
    const saved: Document = {
      ...opened,
      content: "Words this tab saved",
      updatedAt: "2026-10-17T00:00:03.000Z",
      revision: "body:2:sha256:saved",
      bodyRevision: 2,
      contentHash: "sha256:saved",
    };
    const answer = deferred<unknown>();
    const olderRead = deferred<Document>();
    const laterRead = deferred<Document>();
    server.respond = (name) =>
      name === "update-document" ? answer.promise : olderRead.promise;

    let saving!: Promise<unknown>;
    await act(async () => {
      saving = save({ id: "doc-1", content: saved.content });
    });
    await vi.waitFor(() => expect(server.calls).toContain("update-document"));
    await act(async () => {
      void queryClient.invalidateQueries({
        queryKey: documentQueryKey("doc-1"),
      });
    });
    expect(reads()).toHaveLength(2);

    server.respond = () => laterRead.promise;
    await act(async () => {
      answer.resolve({
        ...saved,
        urlPath: "/page/doc-1",
        softDeletedDatabaseIds: [],
      });
      await saving;
    });
    await act(async () => olderRead.resolve(opened));

    expect(cached()).toMatchObject({
      content: saved.content,
      revision: saved.revision,
    });
    expect(reads()).toHaveLength(3);

    await act(async () => laterRead.resolve(saved));
    await vi.waitFor(() => expect(cached()).toEqual(saved));
  });

  it("drops a read from before the saved body that nothing on screen watches", async () => {
    const saved: Document = {
      ...opened,
      content: "Words this tab saved",
      revision: "body:2:sha256:saved",
      bodyRevision: 2,
      contentHash: "sha256:saved",
    };
    const inCollection = documentQueryKey("doc-1", { databaseId: "db-1" });
    const answer = deferred<unknown>();
    const olderRead = deferred<Document>();
    queryClient.setQueryData(inCollection, opened);
    server.respond = (name) =>
      name === "update-document" ? answer.promise : Promise.resolve(saved);

    let saving!: Promise<unknown>;
    await act(async () => {
      saving = save({ id: "doc-1", content: saved.content });
    });
    await vi.waitFor(() => expect(server.calls).toContain("update-document"));
    void queryClient.prefetchQuery({
      queryKey: inCollection,
      queryFn: () => olderRead.promise,
    });
    await act(async () => {
      answer.resolve({
        ...saved,
        urlPath: "/page/doc-1",
        softDeletedDatabaseIds: [],
      });
      await saving;
    });
    await act(async () => olderRead.resolve(opened));

    expect(queryClient.getQueryData(inCollection)).toMatchObject({
      content: saved.content,
      revision: saved.revision,
    });
    expect(queryClient.getQueryState(inCollection)?.isInvalidated).toBe(true);
  });

  it("takes the answer's timestamp without reading again when the body did not move", async () => {
    const titled = "2026-10-17T00:00:03.000Z";
    server.respond = (name) =>
      name === "update-document"
        ? Promise.resolve({
            ...opened,
            title: "Renamed",
            updatedAt: titled,
            urlPath: "/page/doc-1",
            softDeletedDatabaseIds: [],
          })
        : Promise.resolve(opened);

    await act(async () => {
      await save({ id: "doc-1", title: "Renamed" });
    });

    expect(cached()).toEqual({
      ...opened,
      title: "Renamed",
      updatedAt: titled,
    });
    expect(reads()).toHaveLength(1);
  });

  it.each([{ description: "Revised" }, { icon: "📄" }])(
    "refreshes a held GitHub edit after saving %o and keeps its pull request",
    async (patch) => {
      const pullRequest = {
        number: 12,
        url: "https://github.com/acme/site/pull/12",
      };
      const held: Document = {
        ...opened,
        source: {
          mode: "github",
          writeMode: "review",
          githubWriteBack: {
            pullRequest,
            note: { reason: "refused", message: "Could not write this value." },
          },
        },
      };
      const databaseKey = [
        "action",
        "get-content-database",
        { databaseId: "db-1" },
      ];
      queryClient.setQueryData(documentQueryKey(opened.id), held);
      queryClient.setQueryData(databaseKey, {
        database: { id: "db-1" },
        items: [{ id: "item-1", document: held }],
      });
      const fresh = {
        ...opened,
        ...patch,
        source: { ...held.source, githubWriteBack: { pullRequest } },
      };
      server.respond = (name) =>
        Promise.resolve(
          name === "update-document"
            ? { ...fresh, urlPath: "/page/doc-1", softDeletedDatabaseIds: [] }
            : fresh,
        );
      await act(async () => {
        await save({ id: opened.id, ...patch });
      });
      await vi.waitFor(() =>
        expect(cached()?.source?.githubWriteBack).toEqual({ pullRequest }),
      );
      expect(queryClient.getQueryState(databaseKey)?.isInvalidated).toBe(true);
    },
  );

  it("gives list and database rows the answer's timestamp while the page keeps its body", async () => {
    const databaseKey = [
      "action",
      "get-content-database",
      { databaseId: "db-1" },
    ];
    queryClient.setQueryData(LIST_DOCUMENTS_QUERY_KEY, {
      documents: [{ ...opened, content: undefined }],
    });
    queryClient.setQueryData(databaseKey, {
      database: { id: "db-1" },
      items: [{ id: "item-1", document: { ...opened, content: "" } }],
    });
    server.respond = (name) =>
      name === "update-document"
        ? Promise.resolve({
            ...agentEdited,
            icon: "file",
            urlPath: "/page/doc-1",
            softDeletedDatabaseIds: [],
          })
        : deferred<Document>().promise;

    await act(async () => {
      await save({ id: "doc-1", icon: "file" });
    });

    expect(cached()).toMatchObject({
      icon: "file",
      content: opened.content,
      revision: opened.revision,
      updatedAt: opened.updatedAt,
    });
    const list = queryClient.getQueryData<{ documents: Document[] }>(
      LIST_DOCUMENTS_QUERY_KEY,
    );
    const database = queryClient.getQueryData<{
      items: Array<{ document: Document }>;
    }>(databaseKey);
    expect({
      list: list?.documents.find((document) => document.id === "doc-1"),
      database: database?.items.find((item) => item.document.id === "doc-1")
        ?.document,
    }).toMatchObject({
      list: { icon: "file", updatedAt: agentEdited.updatedAt },
      database: { icon: "file", updatedAt: agentEdited.updatedAt },
    });
  });
});
