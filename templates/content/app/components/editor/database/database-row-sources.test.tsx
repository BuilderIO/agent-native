// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DatabaseRowSourcesContext,
  useDatabaseRowSources,
  type DatabaseRowSources,
} from "./database-row-sources";

let queryClient: QueryClient;
let container: HTMLDivElement;
let root: Root;
let fetchMock: ReturnType<typeof vi.fn>;

function databaseReads() {
  return fetchMock.mock.calls.filter(([url]) =>
    String(url).includes("get-content-database"),
  );
}

async function renderRowSources(
  databaseDocumentId: string,
  provided: DatabaseRowSources | null,
) {
  const result: { current: DatabaseRowSources | undefined } = {
    current: undefined,
  };
  function Harness() {
    result.current = useDatabaseRowSources(databaseDocumentId);
    return null;
  }
  await act(async () =>
    root.render(
      <QueryClientProvider client={queryClient}>
        <DatabaseRowSourcesContext.Provider value={provided}>
          <Harness />
        </DatabaseRowSourcesContext.Provider>
      </QueryClientProvider>,
    ),
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return result;
}

const fromTable: DatabaseRowSources = {
  databaseDocumentId: "database-page",
  sources: [],
  systemRole: null,
};

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  fetchMock = vi.fn(() => new Promise<Response>(() => {}));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  queryClient.clear();
  vi.unstubAllGlobals();
});

describe("useDatabaseRowSources", () => {
  it("takes the drawing view's sources without reading the collection", async () => {
    const result = await renderRowSources("database-page", fromTable);

    expect(result.current).toBe(fromTable);
    expect(databaseReads()).toEqual([]);
  });

  it("reads the collection itself outside a view of that collection", async () => {
    const result = await renderRowSources("other-page", fromTable);

    expect(result.current).toBeUndefined();
    expect(databaseReads()).toHaveLength(1);
    expect(String(databaseReads()[0]?.[0])).toContain("documentId=other-page");
  });
});
