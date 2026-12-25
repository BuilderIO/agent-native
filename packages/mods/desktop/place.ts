// Compare the proposed edit with the same edit on a known file. Git can
// reverse a patch perfectly even when it found a different copy.
type Repo = { indexed(args: string[], input?: string): Promise<string> };
type Lines = readonly string[];

/** What one change does to a file: its content before and after, and where to apply each edit. */
export type FileChange = {
  path: string;
  before?: string;
  after?: string;
  edits?: Edit[];
};

/** The message for a change that was refused because of an uncertain place. */
export const unclearPlace = (name: string, operation: "remove" | "update") =>
  `It's unclear which lines ${name} added and which are your own, so nothing was changed. Ask in a chat to ${operation} it, or undo your edits around it and try again.`;

const plain = (repo: Repo, args: string[]) =>
  repo.indexed(["--literal-pathspecs", ...args]);

const diff = (repo: Repo, from: string, to: string, how: string, path = ".") =>
  plain(repo, [
    "diff",
    "--no-ext-diff",
    "--no-textconv",
    "--no-renames",
    ...how.split(" "),
    from,
    to,
    "--",
    path,
  ]);

const changedPaths = async (repo: Repo, from: string, to: string) =>
  (await diff(repo, from, to, "--name-only -z")).split("\0").filter(Boolean);

/** The mode and content ID of a file, or nothing when it doesn't exist. */
async function fileId(repo: Repo, tree: string, path: string) {
  const listed = await plain(repo, ["ls-tree", "--full-tree", tree, path]);
  return listed.split("\t")[0] || undefined;
}

const textOf = (repo: Repo, id: string) =>
  repo.indexed(["cat-file", "blob", id.split(" ")[2] ?? ""]);

type Edit = {
  removed: string[];
  inserted: string[];
  parents: { line: string; count: number }[];
  above: string[];
  below: string[];
  neighbours: number[];
  copies?: number;
  // Only kept while comparing. Never persisted in a mod receipt.
  lines?: Lines;
};

const indent = (line: string) => line.length - line.trimStart().length;

// Follow decreasing indentation, without interpreting punctuation, quotes,
// comments or file extensions. Count a nested line within its parent, so
// another function using the same call doesn't count as a copy.
function context(
  lines: Lines,
  start: number,
  stop: number,
  inserted: string[],
  comparing: boolean,
) {
  const removed = lines.slice(start, stop);
  const first = (removed.length ? removed : inserted).find((line) =>
    line.trim(),
  );
  let depth = first ? indent(first) : 0;
  const ancestors: number[] = [];
  for (let i = start - 1; i >= 0 && depth; i--) {
    const line = lines[i] ?? "";
    if (!line.trim() || indent(line) >= depth) continue;
    ancestors.push(i);
    depth = indent(line);
  }
  let left = 0;
  let right = lines.length;
  const parents = ancestors.reverse().map((index) => {
    const line = lines[index] ?? "";
    let count = 0;
    for (let i = left; i < right; i++)
      if (lines[i]?.trim() === line.trim()) count++;
    left = index + 1;
    for (let i = left; i < right; i++) {
      const next = lines[i];
      if (next?.trim() && indent(next) <= indent(line)) {
        right = i;
        break;
      }
    }
    return { line, count };
  });
  const outer = ancestors[0] ?? start;
  // With no enclosing line, compare the nearest unchanged lines instead.
  // A newly repeated neighbour makes an otherwise identical match ambiguous.
  const neighbours = parents.length
    ? []
    : [lines[start - 1], lines[stop]].map((line) =>
        line?.trim()
          ? lines.reduce((n, current) => n + Number(current === line), 0)
          : 0,
      );
  let copies = 0;
  if (removed.length) {
    for (let i = 0; i + removed.length <= lines.length; i++) {
      if (
        lines[i] === removed[0] &&
        removed.every((line, j) => lines[i + j] === line)
      )
        copies++;
    }
  }
  return {
    copies,
    ...(comparing ? { lines } : {}),
    removed,
    inserted,
    parents,
    neighbours,
    above: lines.slice(
      Math.max(parents.length ? outer : 0, start - (comparing ? 16 : 8)),
      start,
    ),
    below: lines.slice(stop, stop + (comparing ? 11 : 3)),
  };
}

async function editsOf(
  repo: Repo,
  from: string,
  to: string,
  path: string,
  before: string,
  after: string,
  comparing = false,
) {
  // Retain the line terminators. Dropping a final newline is an edit too.
  const fromLines = (await textOf(repo, before)).split(/(?<=\n)/);
  const toLines = (await textOf(repo, after)).split(/(?<=\n)/);
  const edits: Edit[] = [];
  const patch = await diff(repo, from, to, "-U0", path);
  for (const [, a, n = "1", b, m = "1"] of patch.matchAll(
    /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm,
  )) {
    let start = Number(a) - (n === "0" ? 0 : 1);
    let at = Number(b) - (m === "0" ? 0 : 1);
    // Git can put an identical closing line at either edge of a pure
    // insertion or deletion. Compare the same rightmost equivalent range.
    const lines = n === "0" ? toLines : fromLines;
    const size = Number(n === "0" ? m : n);
    let pos = n === "0" ? at : start;
    if ((n === "0" || m === "0") && size) {
      while (
        pos + size < lines.length &&
        lines[pos] === lines[pos + size] &&
        fromLines[start] === toLines[at]
      ) {
        pos++;
        start++;
        at++;
      }
    }
    edits.push(
      context(
        fromLines,
        start,
        start + Number(n),
        toLines.slice(at, at + Number(m)),
        comparing,
      ),
    );
  }
  return edits;
}

const equal = (a: Lines, b: Lines) =>
  a.length === b.length && a.every((line, i) => line === b[i]);

function inOrder(expected: Lines, actual: Lines) {
  let at = 0;
  for (const line of actual) if (line === expected[at]) at++;
  return at === expected.length;
}

function samePlace(expected: Edit, actual: Edit) {
  if (
    !equal(expected.removed, actual.removed) ||
    !equal(expected.inserted, actual.inserted)
  )
    return false;
  if (
    expected.parents.length !== actual.parents.length ||
    expected.parents.some(({ line, count }, i) => {
      const parent = actual.parents[i];
      if (!parent) return true;
      if (parent.line === line) return parent.count > count;
      // A rename is possible only when the previous enclosing line is gone.
      return (
        actual.lines?.some((entry) => entry.trim() === line.trim()) ?? true
      );
    })
  )
    return false;
  if (
    expected.neighbours.some(
      (count, i) => count > 0 && (actual.neighbours[i] ?? 0) > count,
    )
  )
    return false;
  // Extra lines near a unique edit are harmless. At top level we still
  // need the unchanged context on either side, in its original order.
  if (
    expected.removed.length &&
    actual.copies !== undefined &&
    expected.copies !== undefined &&
    actual.copies <= expected.copies
  )
    return (
      expected.parents.length > 0 ||
      (inOrder(expected.above, actual.above) &&
        inOrder(expected.below, actual.below))
    );
  // Outside an indented region the unchanged neighbours locate the edit.
  // Extra lines before or after the file don't change those neighbours.
  if (expected.above.length) {
    const above = actual.above.slice(-expected.above.length);
    if (!equal(expected.above, above)) {
      // Independent insertions can shift a short file's earlier lines, but
      // they must not replace or reorder the immediate context.
      if (
        expected.parents.length ||
        !equal(expected.above.slice(-3), actual.above.slice(-3))
      )
        return false;
      if (!inOrder(expected.above, actual.above)) return false;
    }
  }
  return equal(expected.below, actual.below.slice(0, expected.below.length));
}

export async function changesBetween(repo: Repo, from: string, to: string) {
  const changes: FileChange[] = [];
  for (const path of await changedPaths(repo, from, to)) {
    const before = await fileId(repo, from, path);
    const after = await fileId(repo, to, path);
    const edits =
      before && after && before.split(" ")[0] === after.split(" ")[0]
        ? await editsOf(repo, from, to, path, before, after)
        : undefined;
    changes.push({
      path,
      ...(before ? { before } : {}),
      ...(after ? { after } : {}),
      ...(edits?.length ? { edits } : {}),
    });
  }
  return changes;
}

export async function doesOnly(
  repo: Repo,
  from: string,
  to: string,
  changes: readonly FileChange[],
  mods?: string,
) {
  const paths = await changedPaths(repo, from, to);
  for (const path of new Set([...paths, ...changes.map((c) => c.path)])) {
    const now = await fileId(repo, from, path);
    const next = await fileId(repo, to, path);
    if (mods && now === (await fileId(repo, mods, path))) continue;
    const change = changes.find((c) => c.path === path);
    if (!change) return false;
    if (now === change.before && next === change.after) continue;
    const expected = change.edits;
    if (!expected || !now || !next || now.split(" ")[0] !== next.split(" ")[0])
      return false;
    const actual = await editsOf(repo, from, to, path, now, next, true);
    if (
      actual.length !== expected.length ||
      actual.some((edit, i) => {
        const prior = expected[i];
        return !prior || !samePlace(prior, edit);
      })
    )
      return false;
  }
  return true;
}
