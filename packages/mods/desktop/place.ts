import * as NodeModule from "node:module";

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
  original?: ReadonlySet<string>,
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
    // A new line above an existing block is not its enclosing declaration.
    if (original && !original.has(line)) continue;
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
  original?: ReadonlySet<string>,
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
        original,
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
  if (
    !expected.removed.length &&
    inOrder(expected.above, actual.above) &&
    inOrder(expected.below, actual.below)
  )
    return true;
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
  unedited?: string | readonly (readonly [string, string])[],
) {
  const pairs: readonly (readonly [string, string])[] =
    typeof unedited === "string" ? [[from, unedited]] : (unedited ?? []);
  const isUnedited = async (path: string) => {
    for (const [one, two] of pairs)
      if ((await fileId(repo, one, path)) === (await fileId(repo, two, path)))
        return true;
    return false;
  };
  const paths = await changedPaths(repo, from, to);
  for (const path of new Set([...paths, ...changes.map((c) => c.path)])) {
    // Nobody but the mods changed this file, so no line in it is a person's.
    if (await isUnedited(path)) continue;
    const now = await fileId(repo, from, path);
    const next = await fileId(repo, to, path);
    const change = changes.find((c) => c.path === path);
    if (!change) return false;
    if (now === change.before && next === change.after) continue;
    const expected = change.edits;
    if (!expected || !now || !next || now.split(" ")[0] !== next.split(" ")[0])
      return false;
    const matches = (edits: Edit[]) =>
      edits.length === expected.length &&
      edits.every((edit, i) => {
        const prior = expected[i];
        return prior && samePlace(prior, edit);
      });
    if (matches(await editsOf(repo, from, to, path, now, next, true))) continue;
    if (!change.before) return false;
    const original = new Set(
      (await textOf(repo, change.before)).split(/(?<=\n)/),
    );
    if (
      !matches(await editsOf(repo, from, to, path, now, next, true, original))
    )
      return false;
  }
  return true;
}

// A no-op can mean the draft already has the requested change. A moved
// contribution, however, must not survive a successful removal.
export async function alreadyApplied(
  repo: Repo,
  saved: string,
  target: string,
  draft: string,
) {
  for (const change of await changesBetween(repo, saved, target)) {
    const kept = await fileId(repo, draft, change.path);
    if (kept === change.after) continue;
    if (!change.edits || !kept || !change.after) return false;
    const lines = async (id: string) =>
      new Set((await textOf(repo, id)).split("\n").map((line) => line.trim()));
    const wanted = await lines(change.after);
    const actual = await lines(kept);
    for (const { removed } of change.edits)
      if (
        removed.some(
          (line) =>
            line.trim() && !wanted.has(line.trim()) && actual.has(line.trim()),
        )
      )
        return false;
  }
  return true;
}

// Node's default strip mode works across CLI and Electron versions. It can
// reject valid, non-erasable TypeScript, so only count explicit syntax errors.
function syntaxOf(path: string, text: string): "valid" | "broken" | "unknown" {
  const json = path.endsWith(".json");
  try {
    if (json) JSON.parse(text);
    else NodeModule.stripTypeScriptTypes(text);
    return "valid";
  } catch (error) {
    const code =
      error instanceof Error && "code" in error ? error.code : undefined;
    if (
      (json && error instanceof SyntaxError) ||
      code === "ERR_INVALID_TYPESCRIPT_SYNTAX"
    )
      return "broken";
    // Parser errors can contain private source lines. Report only the category.
    console.warn(
      "Mod syntax check inconclusive:",
      code === "ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX"
        ? "unsupported TypeScript syntax"
        : "parser unavailable or incompatible",
    );
    return "unknown";
  }
}

export async function preservesSyntax(
  repo: Repo,
  before: string,
  after: string,
) {
  for (const path of await changedPaths(repo, before, after)) {
    if (!/\.(?:[cm]?[jt]s|json)$/.test(path)) continue;
    const next = await fileId(repo, after, path);
    if (!next || !next.includes(" blob ")) continue;
    if (syntaxOf(path, await textOf(repo, next)) !== "broken") continue;
    const prior = await fileId(repo, before, path);
    if (prior && syntaxOf(path, await textOf(repo, prior)) === "valid")
      return false;
  }
  return true;
}

// Git can reject even adjacent edits. For small independent changes, project
// both sets of ranges onto their common input. Do not guess where a repeated
// block came from, or place a personal edit inside a removed range.
export async function separateLines(
  repo: Repo & { tree(): Promise<string> },
  installed: string,
  current: string,
  target: string,
) {
  const ranges = async (path: string, tree: string) =>
    [
      ...(
        await diff(repo, installed, tree, "-U0 --no-indent-heuristic", path)
      ).matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm),
    ].map(([, a, n = "1", b, m = "1"]) => ({
      start: Number(a) - Number(n !== "0"),
      size: Number(n),
      at: Number(b) - Number(m !== "0"),
      count: Number(m),
    }));
  await repo.indexed(["read-tree", current]);
  for (const path of await changedPaths(repo, installed, target)) {
    const old = await fileId(repo, installed, path);
    const now = await fileId(repo, current, path);
    const next = await fileId(repo, target, path);
    if (
      !old ||
      !now ||
      !next ||
      !old.startsWith("100644 ") ||
      !now.startsWith("100644 ") ||
      !next.startsWith("100644 ")
    )
      return;
    const read = async (id: string) =>
      (await textOf(repo, id)).split(/(?<=\n)/);
    const original = await read(old);
    let source = await read(now);
    const result = await read(next);
    const mine = await ranges(path, current);
    const incoming = await ranges(path, target);
    if (
      !incoming.length ||
      original
        .concat(source, result)
        .some((line) => line.includes("\0") || line.includes("\uFFFD"))
    )
      return;
    // Only the lines being removed and the surrounding anchors need to
    // distinguish this contribution. Common lines elsewhere may be repeated.
    const known = new Set(
      incoming.flatMap(({ start, size }) =>
        original
          .slice(Math.max(0, start - 1), start + size + 1)
          .map((line) => line.trim()),
      ),
    );
    // A moved line has two possible origins. Never treat it as an
    // independent insertion simply because it moved across the mod.
    for (const edit of mine)
      if (edit.size) known.add(original[edit.start]?.trim() ?? "");
    for (const edit of mine) {
      if (
        edit.size > 1 ||
        edit.count > 1 ||
        (edit.count && known.has(source[edit.at]?.trim() ?? ""))
      )
        return;
    }
    for (const change of incoming.reverse()) {
      let start = change.start;
      const inside: string[] = [];
      for (const edit of mine) {
        const touches =
          edit.start + edit.size === change.start ||
          edit.start === change.start + change.size;
        // A line at the edge of a replacement can belong on either side
        // of the restored text. Repeated boundary lines can also slide.
        if (
          touches &&
          ((change.count && !edit.size) ||
            (mine.length > 1 && !edit.size) ||
            original[edit.start - 1] === original[edit.start] ||
            original[edit.start] === original[edit.start + 1])
        )
          return;
        if (edit.start + edit.size <= change.start)
          start += edit.count - edit.size;
        else if (edit.start < change.start + change.size) {
          if (edit.size || change.count) return;
          inside.push(...source.slice(edit.at, edit.at + edit.count));
        }
      }
      if (
        !equal(
          source
            .slice(start, start + change.size + inside.length)
            .filter((line) => !inside.includes(line)),
          original.slice(change.start, change.start + change.size),
        )
      )
        return;
      source = source
        .slice(0, start)
        .concat(
          result.slice(change.at, change.at + change.count),
          inside,
          source.slice(start + change.size + inside.length),
        );
    }
    const blob = (
      await repo.indexed(["hash-object", "-w", "--stdin"], source.join(""))
    ).trim();
    await repo.indexed([
      "update-index",
      "--add",
      "--cacheinfo",
      "100644",
      blob,
      path,
    ]);
  }
  return repo.tree();
}

/** Whether a patch was made from exactly these files, so its lines can't be anywhere else. */
export async function madeFrom(repo: Repo, tree: string, patch: string) {
  for (const part of patch.split(/^(?=diff --git )/m)) {
    const path = /^diff --git a\/(.+) b\/\1$/m.exec(part)?.[1];
    if (!path) {
      if (part.trim()) return false;
      continue;
    }
    const id = /^index ([a-f0-9]{7,40})\.\./m.exec(part)?.[1];
    const now = (await fileId(repo, tree, path))?.split(" ")[2];
    const same = now
      ? id && now.startsWith(id)
      : /^new file mode /m.test(part) && id !== undefined && !/[^0]/.test(id);
    if (!same) return false;
  }
  return true;
}
