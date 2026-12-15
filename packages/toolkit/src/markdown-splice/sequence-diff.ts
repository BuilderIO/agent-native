import { must, orZero } from "./parse.js";

export type SequenceRegion =
  | { kind: "equal"; aStart: number; bStart: number; length: number }
  | {
      kind: "change";
      aStart: number;
      aEnd: number;
      bStart: number;
      bEnd: number;
    };

const MAX_LCS_CELLS = 4_000_000;

/**
 * Whether `a[i]` and `b[j]`, alike by key, are also written alike. Of the
 * ways to keep the most items, the diff keeps the most written alike.
 */
export type ExactMatch = (i: number, j: number) => boolean;

function matchedPairs(
  a: readonly string[],
  b: readonly string[],
  exact?: ExactMatch,
): Array<[number, number]> {
  const n = a.length;
  const m = b.length;
  if (n === 0 || m === 0 || (n + 1) * (m + 1) > MAX_LCS_CELLS) return [];
  const width = m + 1;
  // Per cell, the most items kept from there on and, of those ways, the most
  // written alike. Neither count passes the shorter side, at most 2,000.
  const kept = new Uint32Array((n + 1) * width);
  const alike = exact ? new Uint16Array((n + 1) * width) : null;
  const better = (cell: number, other: number) =>
    orZero(kept[cell]) - orZero(kept[other]) ||
    (alike ? orZero(alike[cell]) - orZero(alike[other]) : 0);
  const matchKept = (i: number, j: number) =>
    orZero(kept[(i + 1) * width + j + 1]) + 1;
  const matchAlike = (i: number, j: number) =>
    alike
      ? orZero(alike[(i + 1) * width + j + 1]) + (exact?.(i, j) ? 1 : 0)
      : 0;
  // Which of skipping `a[i]` or `b[j]` keeps more; ties skip `a[i]`.
  const skip = (i: number, j: number) => {
    const down = (i + 1) * width + j;
    const right = i * width + j + 1;
    return better(down, right) >= 0 ? down : right;
  };
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const cell = i * width + j;
      const skipped = skip(i, j);
      let count = orZero(kept[skipped]);
      let same = alike ? orZero(alike[skipped]) : 0;
      if (a[i] === b[j]) {
        const matchCount = matchKept(i, j);
        const matchSame = matchAlike(i, j);
        if (matchCount > count || (matchCount === count && matchSame >= same)) {
          count = matchCount;
          same = matchSame;
        }
      }
      kept[cell] = count;
      if (alike) alike[cell] = same;
    }
  }
  const pairs: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    const cell = i * width + j;
    if (
      a[i] === b[j] &&
      matchKept(i, j) === orZero(kept[cell]) &&
      matchAlike(i, j) === (alike ? orZero(alike[cell]) : 0)
    ) {
      pairs.push([i, j]);
      i++;
      j++;
    } else if (skip(i, j) === (i + 1) * width + j) {
      i++;
    } else {
      j++;
    }
  }
  return pairs;
}

export function diffSequences(
  a: readonly string[],
  b: readonly string[],
  exact?: ExactMatch,
): SequenceRegion[] {
  let prefix = 0;
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) {
    prefix++;
  }
  let suffix = 0;
  while (
    suffix < a.length - prefix &&
    suffix < b.length - prefix &&
    a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
  ) {
    suffix++;
  }
  const middle = matchedPairs(
    a.slice(prefix, a.length - suffix),
    b.slice(prefix, b.length - suffix),
    exact && ((i, j) => exact(i + prefix, j + prefix)),
  ).map(([i, j]): [number, number] => [i + prefix, j + prefix]);

  const matches: Array<[number, number]> = [];
  for (let k = 0; k < prefix; k++) matches.push([k, k]);
  matches.push(...middle);
  for (let k = suffix; k > 0; k--) {
    matches.push([a.length - k, b.length - k]);
  }

  const regions: SequenceRegion[] = [];
  let i = 0;
  let j = 0;
  let index = 0;
  while (index < matches.length) {
    const [mi, mj] = must(matches[index]);
    if (mi > i || mj > j) {
      regions.push({
        kind: "change",
        aStart: i,
        aEnd: mi,
        bStart: j,
        bEnd: mj,
      });
    }
    let length = 1;
    for (;;) {
      const following = matches[index + length];
      if (
        index + length >= matches.length ||
        must(following)[0] !== mi + length ||
        must(following)[1] !== mj + length
      ) {
        break;
      }
      length++;
    }
    regions.push({ kind: "equal", aStart: mi, bStart: mj, length });
    i = mi + length;
    j = mj + length;
    index += length;
  }
  if (i < a.length || j < b.length) {
    regions.push({
      kind: "change",
      aStart: i,
      aEnd: a.length,
      bStart: j,
      bEnd: b.length,
    });
  }
  return regions;
}

export type AlignOp =
  | { kind: "pair"; a: number; b: number }
  | { kind: "delete"; a: number }
  | { kind: "insert"; b: number };

const MAX_ALIGN_CELLS = 10_000;

export function alignItems(
  aCount: number,
  bCount: number,
  pairCost: (a: number, b: number) => number,
): AlignOp[] {
  if ((aCount + 1) * (bCount + 1) > MAX_ALIGN_CELLS) {
    return [
      ...Array.from(
        { length: aCount },
        (_, a): AlignOp => ({
          kind: "delete",
          a,
        }),
      ),
      ...Array.from(
        { length: bCount },
        (_, b): AlignOp => ({
          kind: "insert",
          b,
        }),
      ),
    ];
  }
  const width = bCount + 1;
  const cost = new Float64Array((aCount + 1) * width);
  for (let a = aCount; a >= 0; a--) {
    for (let b = bCount; b >= 0; b--) {
      if (a === aCount && b === bCount) continue;
      let best = Number.POSITIVE_INFINITY;
      if (a < aCount) {
        best = Math.min(best, orZero(cost[(a + 1) * width + b]) + 1);
      }
      if (b < bCount) {
        best = Math.min(best, orZero(cost[a * width + b + 1]) + 1);
      }
      if (a < aCount && b < bCount) {
        best = Math.min(
          best,
          orZero(cost[(a + 1) * width + b + 1]) + pairCost(a, b),
        );
      }
      cost[a * width + b] = best;
    }
  }
  const ops: AlignOp[] = [];
  let a = 0;
  let b = 0;
  while (a < aCount || b < bCount) {
    const here = orZero(cost[a * width + b]);
    if (
      a < aCount &&
      b < bCount &&
      here === orZero(cost[(a + 1) * width + b + 1]) + pairCost(a, b)
    ) {
      ops.push({ kind: "pair", a, b });
      a++;
      b++;
    } else if (
      b >= bCount ||
      (a < aCount && here === orZero(cost[(a + 1) * width + b]) + 1)
    ) {
      ops.push({ kind: "delete", a });
      a++;
    } else {
      ops.push({ kind: "insert", b });
      b++;
    }
  }
  return ops;
}
