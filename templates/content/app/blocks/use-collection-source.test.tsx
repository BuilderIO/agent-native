// @vitest-environment happy-dom

import {
  CancelledError,
  notifyManager,
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { documentQueryKey } from "@/lib/document-query";
import { trackDocumentReadFailures } from "@/lib/document-read-failures";

const reads = vi.hoisted(() => ({
  answer: vi.fn<(id: string) => Promise<unknown>>(),
  rows: vi.fn<() => Promise<unknown>>(),
}));

vi.mock("@/hooks/use-documents", async () => {
  const { runActionQueryRead } = await import("@agent-native/core/client");
  return {
    useDocument: (id: string | null) => {
      const queryClient = useQueryClient();
      trackDocumentReadFailures(queryClient);
      const queryKey = documentQueryKey(id ?? "");
      return useQuery({
        queryKey,
        queryFn: ({ signal }) =>
          runActionQueryRead(queryClient, queryKey, signal, () =>
            reads.answer(id ?? ""),
          ),
        enabled: Boolean(id),
        retry: false,
        staleTime: 0,
      });
    },
  };
});

import {
  COLLECTION_SOURCE_RECHECK_DELAYS_MS,
  useCollectionSource,
} from "./use-collection-source";

const DATABASE = "db-1";
const SOURCE = "source-page";
const READ_MS = 50;
const collectionPage = { id: SOURCE, database: { id: DATABASE } };
const rowsKey = ["action", "get-content-database", { documentId: SOURCE }];

const failure = (status?: number) =>
  Object.assign(new Error(`read failed${status ? ` ${status}` : ""}`), {
    ...(status === undefined ? {} : { status }),
  });

const slowly = (outcome: unknown) => () =>
  new Promise<unknown>((resolve, reject) => {
    setTimeout(() => {
      if (outcome instanceof Error) reject(outcome);
      else resolve(outcome);
    }, READ_MS);
  });

const answer = (outcome: unknown) =>
  reads.answer.mockImplementation(slowly(outcome));
const answerOnce = (outcome: unknown) =>
  reads.answer.mockImplementationOnce(slowly(outcome));

type Seen = ReturnType<typeof useCollectionSource>;

let root: Root;
let host: HTMLDivElement;
let queryClient: QueryClient;
let seen: Seen[];
let rechecks: IterableIterator<number>;

function Probe({ index }: { index: number }) {
  seen[index] = useCollectionSource(DATABASE, SOURCE);
  return null;
}

function Rows() {
  useQuery({ queryKey: rowsKey, queryFn: reads.rows });
  return null;
}

const shown = () =>
  seen.every((block) => block.document !== undefined && !block.unavailable);
const waiting = () =>
  seen.every((block) => block.document === undefined && !block.unavailable);
const unavailable = () => seen.every((block) => block.unavailable);

async function settle(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function mount(blocks = 1) {
  seen = [];
  rechecks = COLLECTION_SOURCE_RECHECK_DELAYS_MS.values();
  await act(async () => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <Rows />
        {Array.from({ length: blocks }, (_, index) => (
          <Probe key={index} index={index} />
        ))}
      </QueryClientProvider>,
    );
  });
  await settle(READ_MS);
}

async function readSourceAgain() {
  rechecks = COLLECTION_SOURCE_RECHECK_DELAYS_MS.values();
  await act(async () => {
    void queryClient.invalidateQueries({ queryKey: documentQueryKey(SOURCE) });
  });
  await settle(READ_MS);
}

async function recheck() {
  const next = rechecks.next();
  if (next.done) throw new Error("no recheck left");
  await settle(next.value + READ_MS);
}

async function runOutRechecks() {
  for (const delay of rechecks) await settle(delay + READ_MS);
}

function spyOnInvalidations() {
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  return () => invalidate.mock.calls.map(([, options]) => options);
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  notifyManager.setScheduler(queueMicrotask);
  reads.answer.mockReset();
  reads.rows.mockReset();
  reads.rows.mockImplementation(slowly({ rows: [] }));
  queryClient = new QueryClient();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  queryClient.clear();
  notifyManager.setScheduler((callback) => setTimeout(callback, 0));
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useCollectionSource", () => {
  it.each([
    ["a server error", failure(503)],
    ["a timeout", failure(408)],
    ["a dropped connection", failure()],
  ])(
    "keeps six loaded views on screen when a re-read fails with %s, with one read per recheck",
    async (_, error) => {
      answer(collectionPage);
      await mount(6);
      expect(shown()).toBe(true);
      expect(reads.answer).toHaveBeenCalledTimes(1);

      answer(error);
      await readSourceAgain();
      expect(reads.answer).toHaveBeenCalledTimes(2);
      expect(shown()).toBe(true);

      for (const readsSoFar of [3, 4, 5]) {
        await recheck();
        expect(reads.answer).toHaveBeenCalledTimes(readsSoFar);
        expect(shown()).toBe(true);
      }

      await settle(10_000);
      expect(reads.answer).toHaveBeenCalledTimes(5);
      expect(shown()).toBe(true);
    },
  );

  it("brings six views back and refreshes their rows once when the first recheck succeeds", async () => {
    answer(collectionPage);
    await mount(6);
    expect(reads.rows).toHaveBeenCalledTimes(1);

    answerOnce(failure(502));
    await readSourceAgain();
    const invalidations = spyOnInvalidations();
    await recheck();

    expect(reads.answer).toHaveBeenCalledTimes(3);
    expect(shown()).toBe(true);
    expect(reads.rows).toHaveBeenCalledTimes(2);
    expect(invalidations().length).toBeGreaterThan(0);
    expect(
      invalidations().every((options) => options?.cancelRefetch === false),
    ).toBe(true);

    await runOutRechecks();
    expect(reads.answer).toHaveBeenCalledTimes(3);
    expect(reads.rows).toHaveBeenCalledTimes(2);
  });

  it("hides a view while a lapsed sign-in is rechecked, and shows it again when the recheck succeeds", async () => {
    answer(collectionPage);
    await mount(6);

    answerOnce(failure(401));
    await readSourceAgain();
    expect(waiting()).toBe(true);

    await recheck();
    expect(reads.answer).toHaveBeenCalledTimes(3);
    expect(shown()).toBe(true);
    expect(reads.rows).toHaveBeenCalledTimes(2);
  });

  it("says a loaded collection is unavailable at once on a 404, and shows it again if a recheck finds it", async () => {
    answer(collectionPage);
    await mount();

    answerOnce(failure(404));
    await readSourceAgain();
    expect(unavailable()).toBe(true);

    await recheck();
    expect(shown()).toBe(true);
    expect(seen[0]?.document).toEqual(collectionPage);
  });

  it("waits out the rechecks before calling a never-loaded collection unavailable after a server error", async () => {
    answer(failure(503));
    await mount();
    expect(reads.answer).toHaveBeenCalledTimes(1);
    expect(waiting()).toBe(true);

    for (const readsSoFar of [2, 3]) {
      await recheck();
      expect(reads.answer).toHaveBeenCalledTimes(readsSoFar);
      expect(waiting()).toBe(true);
    }

    await recheck();
    expect(reads.answer).toHaveBeenCalledTimes(4);
    expect(unavailable()).toBe(true);

    await settle(10_000);
    expect(reads.answer).toHaveBeenCalledTimes(4);
  });

  it("counts rechecks called off on a hidden tab, and gives up on a never-loaded collection after the third", async () => {
    answer(failure(503));
    await mount();
    expect(waiting()).toBe(true);

    answer(new CancelledError({ revert: true }));
    for (const readsSoFar of [2, 3]) {
      await recheck();
      expect(reads.answer).toHaveBeenCalledTimes(readsSoFar);
      expect(waiting()).toBe(true);
    }

    await recheck();
    expect(reads.answer).toHaveBeenCalledTimes(4);
    expect(unavailable()).toBe(true);
  });

  it("keeps to three rechecks when a recheck's lapsed sign-in drops the loaded collection", async () => {
    answer(collectionPage);
    await mount();

    answerOnce(failure(503));
    await readSourceAgain();
    expect(shown()).toBe(true);

    answerOnce(failure(401));
    answer(failure(503));
    await recheck();
    expect(reads.answer).toHaveBeenCalledTimes(3);
    expect(waiting()).toBe(true);

    await recheck();
    expect(reads.answer).toHaveBeenCalledTimes(4);
    expect(waiting()).toBe(true);

    await recheck();
    expect(reads.answer).toHaveBeenCalledTimes(5);
    expect(unavailable()).toBe(true);

    await settle(10_000);
    expect(reads.answer).toHaveBeenCalledTimes(5);
  });

  it("says a never-loaded collection is unavailable at once on a 403, and shows it when a recheck finds it", async () => {
    answerOnce(failure(403));
    answer(collectionPage);
    await mount();
    expect(unavailable()).toBe(true);

    const invalidations = spyOnInvalidations();
    await recheck();
    expect(shown()).toBe(true);
    expect(seen[0]?.document).toEqual(collectionPage);
    expect(reads.rows).toHaveBeenCalledTimes(2);
    expect(
      invalidations().every((options) => options?.cancelRefetch === false),
    ).toBe(true);
  });

  it("rechecks a new failure afresh after the collection came back", async () => {
    answer(failure(503));
    await mount();
    await runOutRechecks();
    expect(unavailable()).toBe(true);

    answer(collectionPage);
    await readSourceAgain();
    expect(shown()).toBe(true);

    answerOnce(failure(401));
    await readSourceAgain();
    expect(waiting()).toBe(true);

    await recheck();
    expect(shown()).toBe(true);
  });

  it("says a page that is not the linked collection is unavailable", async () => {
    answer({ id: SOURCE, database: { id: "other" } });
    await mount();
    expect(unavailable()).toBe(true);
  });
});
