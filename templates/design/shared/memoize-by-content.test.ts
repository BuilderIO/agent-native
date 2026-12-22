import { expect, it, vi } from "vitest";

import {
  MAX_CACHED_CONTENT_CHARS,
  memoizeByContent,
} from "./memoize-by-content";

it("serves a primed result without computing it, and never replaces a computed one", () => {
  const compute = vi.fn((content: string) => content.length);
  const memo = memoizeByContent(4, compute);

  memo.prime("abc", 99);
  expect(memo.has("abc")).toBe(true);
  expect(memo("abc")).toBe(99);

  expect(memo("de")).toBe(2);
  memo.prime("de", 7);
  expect(memo("de")).toBe(2);
  expect(compute).toHaveBeenCalledTimes(1);
});

it("uses the smaller default budget while preserving a larger preview budget", () => {
  const compute = (content: string) => content.length;
  const memo = memoizeByContent(256, compute);
  const preview = memoizeByContent(
    256,
    compute,
    undefined,
    MAX_CACHED_CONTENT_CHARS,
  );
  const older = "a".repeat(5_000_000);
  const newer = "b".repeat(5_000_000);

  for (const cache of [memo, preview]) {
    cache.prime(older, older.length);
    expect(cache(newer)).toBe(newer.length);
    expect(cache.has(newer)).toBe(true);
  }

  expect(memo.has(older)).toBe(false);
  expect(preview.has(older)).toBe(true);
});

it("derives from a named earlier document even after other documents were used since", () => {
  const compute = vi.fn((content: string) => content.length);
  const memo = memoizeByContent(
    16,
    compute,
    (previousContent, previous, content) =>
      content.startsWith(previousContent) ? previous + 1000 : null,
  );
  memo("edited");
  for (const other of ["p", "q", "r", "s", "t"]) memo(other);
  compute.mockClear();

  expect(memo.derivedFrom("edited", "edited-undone")).toBe(1006);
  expect(compute).not.toHaveBeenCalled();
  expect(memo.derivedFrom("never-seen", "fresh")).toBe(5);
  expect(compute).toHaveBeenCalledTimes(1);
});

it("clears all source keys and resets the character budget", () => {
  const memo = memoizeByContent(
    4,
    (content: string) => content.length,
    undefined,
    8,
  );
  const old = "aaaaa";
  const first = "bbb";
  const second = "ccc";

  memo(old);
  memo.clear();
  expect(memo.has(old)).toBe(false);

  memo(first);
  memo(second);
  expect(memo.has(first)).toBe(true);
  expect(memo.has(second)).toBe(true);
});
