// @vitest-environment happy-dom

import {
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
}));

vi.mock("@/hooks/use-documents", () => ({
  useDocument: (id: string | null) => {
    trackDocumentReadFailures(useQueryClient());
    return useQuery({
      queryKey: documentQueryKey(id ?? ""),
      queryFn: () => reads.answer(id ?? ""),
      enabled: Boolean(id),
      retry: false,
      staleTime: 0,
    });
  },
}));

import {
  COLLECTION_SOURCE_RECHECK_DELAYS_MS,
  useCollectionSource,
} from "./use-collection-source";

const DATABASE = "db-1";
const SOURCE = "source-page";
const collectionPage = { id: SOURCE, database: { id: DATABASE } };

const failure = (status?: number) =>
  Object.assign(new Error(`read failed${status ? ` ${status}` : ""}`), {
    ...(status === undefined ? {} : { status }),
  });

type Seen = ReturnType<typeof useCollectionSource>;

let root: Root;
let host: HTMLDivElement;
let queryClient: QueryClient;
let seen: Seen[];

function Probe({ index }: { index: number }) {
  seen[index] = useCollectionSource(DATABASE, SOURCE);
  return null;
}

async function mount(blocks = 1) {
  seen = [];
  await act(async () => {
    root.render(
      <QueryClientProvider client={queryClient}>
        {Array.from({ length: blocks }, (_, index) => (
          <Probe key={index} index={index} />
        ))}
      </QueryClientProvider>,
    );
  });
  await settle();
}

async function settle(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function readSourceAgain() {
  await settle(100);
  await act(async () => {
    await queryClient
      .invalidateQueries({ queryKey: documentQueryKey(SOURCE) })
      .catch(() => {});
  });
  await settle();
}

async function runOutRechecks() {
  for (const delay of COLLECTION_SOURCE_RECHECK_DELAYS_MS) await settle(delay);
}

beforeEach(() => {
  vi.useFakeTimers();
  notifyManager.setScheduler(queueMicrotask);
  reads.answer.mockReset();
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
});

describe("useCollectionSource", () => {
  it.each([
    ["a server error", failure(503)],
    ["a timeout", failure(408)],
    ["a dropped connection", failure()],
    ["a sign-in that lapsed", failure(401)],
  ])(
    "keeps every loaded collection on screen when a re-read fails with %s",
    async (_, error) => {
      reads.answer.mockResolvedValue(collectionPage);
      await mount(6);
      expect(seen.every((block) => block.document && !block.unavailable)).toBe(
        true,
      );

      reads.answer.mockRejectedValue(error);
      await readSourceAgain();
      expect(reads.answer).toHaveBeenCalledTimes(2);
      expect(seen.every((block) => block.document && !block.unavailable)).toBe(
        true,
      );

      await runOutRechecks();
      expect(reads.answer.mock.calls.length).toBeGreaterThan(2);
      expect(seen.every((block) => block.document && !block.unavailable)).toBe(
        true,
      );
    },
  );

  it("rechecks a failed re-read and recovers when the server answers again", async () => {
    reads.answer.mockResolvedValue(collectionPage);
    await mount();
    const before = reads.answer.mock.calls.length;

    reads.answer.mockRejectedValueOnce(failure(502));
    await readSourceAgain();
    reads.answer.mockResolvedValue(collectionPage);
    await settle(COLLECTION_SOURCE_RECHECK_DELAYS_MS[0]);

    expect(reads.answer.mock.calls.length).toBe(before + 2);
    expect(seen[0]).toMatchObject({ unavailable: false });
    await runOutRechecks();
    expect(reads.answer.mock.calls.length).toBe(before + 2);
  });

  it("marks a loaded collection unavailable once its page keeps answering 404", async () => {
    reads.answer.mockResolvedValue(collectionPage);
    await mount();

    reads.answer.mockRejectedValue(failure(404));
    await readSourceAgain();
    expect(seen[0]).toMatchObject({ unavailable: false });

    await runOutRechecks();
    expect(seen[0]).toMatchObject({ unavailable: true });
  });

  it("waits out the rechecks before calling a never-loaded collection unavailable after a transient failure", async () => {
    reads.answer.mockRejectedValue(failure(503));
    await mount();
    expect(seen[0]).toMatchObject({ unavailable: false });

    await settle(COLLECTION_SOURCE_RECHECK_DELAYS_MS[0]);
    expect(seen[0]).toMatchObject({ unavailable: false });

    await runOutRechecks();
    expect(seen[0]).toMatchObject({ unavailable: true });
    expect(reads.answer).toHaveBeenCalledTimes(
      1 + COLLECTION_SOURCE_RECHECK_DELAYS_MS.length,
    );
  });

  it("says a never-loaded collection is unavailable on a 403 at once, and shows it when a recheck finds it", async () => {
    reads.answer.mockRejectedValueOnce(failure(403));
    reads.answer.mockResolvedValue(collectionPage);
    await mount();
    expect(seen[0]).toMatchObject({ unavailable: true });

    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    await settle(COLLECTION_SOURCE_RECHECK_DELAYS_MS[0]);
    expect(seen[0]).toMatchObject({ unavailable: false });
    expect(seen[0]?.document).toEqual(collectionPage);
    expect(invalidate).toHaveBeenCalledTimes(2);
  });

  it("says a page that is not the linked collection is unavailable", async () => {
    reads.answer.mockResolvedValue({ id: SOURCE, database: { id: "other" } });
    await mount();
    expect(seen[0]).toMatchObject({ unavailable: true });
  });
});
