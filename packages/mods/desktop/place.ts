// Git takes a mod out at the first place that looks right. After a person moved or copied
// code, that can be their own. So a file they edited only changes where a whole block still
// reads exactly as the mod left it, once. In every other case nothing changes.

type Repo = { indexed(args: string[], input?: string): Promise<string> };
type Lines = readonly string[];

/** What one change does to a file: its content before and after, and to which whole blocks. */
export type FileChange = {
  path: string;
  before?: string;
  after?: string;
  /** Missing when a change isn't inside clear blocks. Then only the whole file counts. */
  blocks?: { before: string[]; after: string[] }[];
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

// Languages where a line that isn't indented starts or ends a block. In others, such as
// Markdown, HTML and Python, nothing marks the end of one.
const hasBlocks = /\.(?:[cm]?[jt]sx?|rs|s?css|less|go|swift|kt|java)$/;
const isOuter = (line: string) => /^\S/.test(line);
const closes = (line: string) => /^[)\]}]/.test(line);
const opens = (line: string) => /(?:[([{]|=>)\s*$/.test(line);
const isImport = (line: string) =>
  /^(?:import\b.*["'][^"']+["'];?|export (?:\*|\{.*\}).* from ["'][^"']+["'];?|(?:pub(?:\([\w: ]+\))? )?(?:use [^{}]*(?:\{[^{}]*\})?|mod \w+);)$/.test(
    line,
  );

/** Where the block that starts at this line ends, if it is a clear one. */
function blockEnd(lines: Lines, start: number) {
  const first = lines[start] ?? "";
  if (!isOuter(first) || closes(first) || !opens(first) || !/\w/.test(first))
    return;
  for (let at = start + 1; at < lines.length; at++) {
    const line = lines[at] ?? "";
    if (!isOuter(line)) continue;
    if (!closes(line)) return;
    if (!opens(line)) return at + 1;
  }
  return;
}

/** The outermost block that holds all of these lines. */
function blockAround(lines: Lines, at: number, end: number) {
  let start = at === end ? at - 1 : at;
  while (start >= 0) {
    const line = lines[start] ?? "";
    if (isOuter(line) && !closes(line)) break;
    start--;
  }
  const stop = start < 0 ? undefined : blockEnd(lines, start);
  if (stop === undefined || end > stop || (at === end && at >= stop)) return;
  return { start, stop };
}

/** Lines that mean the same wherever they are: imports, and blocks that are all there. */
function standsAlone(lines: Lines) {
  let found = false;
  for (let at = 0; at < lines.length; ) {
    const line = lines[at] ?? "";
    if (!line.trim() || /^(?:\/\/|#\[.*\]$)/.test(line)) at++;
    else if (line.startsWith("/*")) {
      const end = lines.findIndex((text, i) => i >= at && text.includes("*/"));
      if (end < 0) return false;
      at = end + 1;
    } else {
      const end = isImport(line) ? at + 1 : blockEnd(lines, at);
      if (end === undefined) return false;
      found = true;
      at = end;
    }
  }
  return found;
}

/** The whole blocks one change of a file touches. Undefined when some of it isn't in one. */
function blocksOf(path: string, before: string, after: string, edits: string) {
  if (!hasBlocks.test(path)) return;
  const from = before.split("\n");
  const to = after.split("\n");
  const ranges: { start: number; stop: number; at: number; end: number }[] = [];
  for (const [, a, aCount = "1", b, bCount = "1"] of edits.matchAll(
    /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm,
  )) {
    let start = Number(a) - (aCount === "0" ? 0 : 1);
    let at = Number(b) - (bCount === "0" ? 0 : 1);
    let stop = start + Number(aCount);
    let end = at + Number(bCount);
    // An import that comes in needs one beside it to find its place by.
    if (start === stop && start > 0 && isImport(from[start - 1] ?? "")) {
      start--;
      at--;
    }
    const alone =
      standsAlone(from.slice(start, stop)) &&
      (at === end || standsAlone(to.slice(at, end)));
    if (!alone) {
      const block = blockAround(from, start, stop);
      if (!block) return;
      at -= start - block.start;
      end += block.stop - stop;
      ({ start, stop } = block);
    }
    const last = ranges.at(-1);
    if (last && start < last.stop) {
      // Another edit in the same block. The later one knows where the block ends now.
      last.stop = Math.max(last.stop, stop);
      last.end = end;
    } else ranges.push({ start, stop, at, end });
  }
  return ranges.map(({ start, stop, at, end }) => ({
    before: from.slice(start, stop),
    after: to.slice(at, end),
  }));
}

/** What a change from one tree to another does, in a form that can be checked later. */
export async function changesBetween(repo: Repo, from: string, to: string) {
  const changes: FileChange[] = [];
  for (const path of await changedPaths(repo, from, to)) {
    const before = await fileId(repo, from, path);
    const after = await fileId(repo, to, path);
    const blocks =
      before && after && before.split(" ")[0] === after.split(" ")[0]
        ? blocksOf(
            path,
            await textOf(repo, before),
            await textOf(repo, after),
            await diff(repo, from, to, "-U0", path),
          )
        : undefined;
    changes.push({
      path,
      ...(before ? { before } : {}),
      ...(after ? { after } : {}),
      ...(blocks?.length ? { blocks } : {}),
    });
  }
  return changes;
}

/** The text with every block replaced, if each one is there exactly once. */
function withBlocks(text: string, blocks: NonNullable<FileChange["blocks"]>) {
  let lines = text.split("\n");
  for (const { before, after } of blocks) {
    const found = lines.flatMap((_, at) =>
      before.every((line, i) => lines[at + i] === line) ? [at] : [],
    );
    const [at] = found;
    if (at === undefined || found.length > 1) return;
    lines = lines.toSpliced(at, before.length, ...after);
  }
  return lines.join("\n");
}

/**
 * Whether going from `from` to `to` does exactly these changes, and nothing to lines that
 * can be a person's own. `mods` is a source without any edits of theirs.
 */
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
    // Nobody but the mods changed this file, so no line in it is a person's.
    if (mods && now === (await fileId(repo, mods, path))) continue;
    const change = changes.find((item) => item.path === path);
    if (!change) return false;
    const { before, after, blocks } = change;
    if (now === before && next === after) continue;
    if (!blocks || !now || !next || now.split(" ")[0] !== next.split(" ")[0])
      return false;
    const expected = withBlocks(await textOf(repo, now), blocks);
    if (expected !== (await textOf(repo, next))) return false;
  }
  return true;
}
