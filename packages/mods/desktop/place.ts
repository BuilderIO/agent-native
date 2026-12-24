// Git takes a mod out at the first place that looks right. After a person moved or copied
// code, that place can be in their own code. These checks tell when it isn't certain.

type Repo = {
  indexed(args: string[], input?: string): Promise<string>;
  tree(): Promise<string>;
};

type Edit = { path: string; lines: readonly string[]; at: number; end: number };

const isWord = (line = "") => /\w/.test(line);
/** Neither blank nor only a comment. */
const isCode = (line: string) =>
  !/^\s*(?:$|\/\/|\/\*(?!.*\*\/\s*\S)|(?:\*|#)(?:\s[^{]*)?$|\*\/|<!--)/.test(
    line,
  );
const indentOf = (line: string) => line.length - line.trimStart().length;

/** The message for a change that was refused because of an uncertain place. */
export const unclearPlace = (name: string, operation: "remove" | "update") =>
  `It's unclear which lines ${name} added and which are your own, so nothing was changed. Ask in a chat to ${operation} it, or undo your edits around it and try again.`;

async function linesOf(repo: Repo, tree: string, path: string) {
  const listed = await repo.indexed([
    "--literal-pathspecs",
    "ls-tree",
    tree,
    "--",
    path,
  ]);
  const blob = /^\d+ blob (\w+)/.exec(listed)?.[1];
  return blob
    ? (await repo.indexed(["cat-file", "blob", blob])).split("\n")
    : [];
}

/** Every place where `to` differs from `from`, as positions in the lines of `to`. */
async function editsBetween(repo: Repo, from: string, to: string) {
  const diff = (how: string[], paths: string[] = []) =>
    repo.indexed([
      "--literal-pathspecs",
      "diff",
      "--no-ext-diff",
      "--no-textconv",
      "--no-renames",
      ...how,
      from,
      to,
      ...paths,
    ]);
  const edits: Edit[] = [];
  // A file that only one side has can't be mistaken for another place.
  for (const path of (
    await diff(["--name-only", "--diff-filter=M", "-z"])
  ).split("\0")) {
    if (!path) continue;
    const lines = await linesOf(repo, to, path);
    for (const [, start, count = "1"] of (
      await diff(["-U0"], ["--", path])
    ).matchAll(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/gm)) {
      const at = Number(start) - (count === "0" ? 0 : 1);
      edits.push({ path, lines, at, end: at + Number(count) });
    }
  }
  return edits;
}

/** The lines that open the blocks around an edit, such as its function and class. */
function blocksAround({ lines, at, end }: Edit) {
  const inside =
    lines.slice(at, end).find(isWord) ?? lines.slice(end).find(isWord);
  if (inside === undefined) return "";
  let indent = indentOf(inside);
  let closes = false;
  const found: string[] = [];
  for (let i = at - 1; i >= 0 && (indent > 0 || closes); i--) {
    const line = lines[i] ?? "";
    if (!isCode(line)) continue;
    if (closes ? indentOf(line) > indent : indentOf(line) >= indent) continue;
    indent = indentOf(line);
    found.push(line.trim());
    // The end of a signature on several lines. Its name is further up.
    closes = /^\s*[)\]}]/.test(line);
    if (closes || isWord(line)) continue;
    // A bracket alone says nothing. The line that starts the block comes just before it,
    // and an entry of a list is known by its first line.
    const previous = lines.slice(0, i).findLast(isCode) ?? "";
    closes = indentOf(previous) === indent && !/[,;[\]{}]\s*$/.test(previous);
    if (!closes && indent > 0) found.push(lines[i + 1]?.trim() ?? "");
  }
  return found.join("\n");
}

/** How often these lines follow each other, whatever their indentation. */
const timesIn = (lines: readonly string[], wanted: readonly string[]) =>
  lines.filter((_, at) =>
    wanted.every((line, i) => lines[at + i]?.trim() === line.trim()),
  ).length;

/** The edit with enough lines to recognize it by, from each side in case the other one changed. */
function viewsOf({ lines, at, end }: Edit, words: number) {
  const reach = (from: number, step: 1 | -1, wanted: number) => {
    let to = from;
    for (let left = wanted; left > 0; to += step) {
      const line = lines[step < 0 ? to - 1 : to];
      if (line === undefined) break;
      if (isWord(line)) left--;
    }
    return to;
  };
  if (at === end)
    return [lines.slice(reach(at, -1, words / 2), reach(end, 1, words / 2))];
  const missing = words - lines.slice(at, end).filter(isWord).length;
  return [
    lines.slice(reach(at, -1, missing), end),
    lines.slice(at, reach(end, 1, missing)),
  ];
}

const placeOf = (edit: Edit) => `${edit.path}\n${blocksAround(edit)}`;

/** Where a mod's lines are, by the blocks around them. */
export async function placesOf(repo: Repo, without: string, present: string) {
  const edits = await editsBetween(repo, without, present);
  return [...new Set(edits.map(placeOf))];
}

/**
 * Whether taking a mod out touched its own lines for certain. `before` and `after` are the
 * source with and without it, and `places` is where its lines went when it was installed.
 * Leave the other mods out of both, or raise `words` when that isn't possible.
 */
export async function isOwnPlace(
  repo: Repo,
  trees: { base: string; before: string; after: string },
  places: readonly string[] | undefined,
  words = 2,
) {
  const edits = Map.groupBy(
    await editsBetween(repo, trees.after, trees.before),
    ({ path }) => path,
  );
  for (const [path, found] of edits) {
    const mine = await linesOf(repo, trees.after, path);
    const original = await linesOf(repo, trees.base, path);
    // Nobody changed anything else in this file.
    if (mine.join("\n") === original.join("\n")) continue;
    const here = new Set(found.map(placeOf));
    const expected = places?.filter((place) => place.startsWith(path + "\n"));
    if (
      expected &&
      (expected.length !== here.size ||
        expected.some((place) => !here.has(place)))
    )
      return false;
    const copied = found
      .flatMap((edit) => viewsOf(edit, words))
      .some((view) => timesIn(mine, view) > timesIn(original, view));
    if (copied) return false;
  }
  return true;
}
