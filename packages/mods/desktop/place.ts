// Git takes a mod out at the first place that looks right. After a person moved or copied
// code, that can be their own. So a file they edited only changes where a whole block of code
// still reads exactly as the mod left it, and nothing else in the file reads the same. In
// every other case nothing changes.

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

/** A statement on one line of its own. */
const isStatement = (line: string) =>
  isOuter(line) && !closes(line) && /^[\w@#].*;\s*$/.test(line);

/**
 * Which lines start outside every bracket, comment and text, so code there is really code.
 * After something this can't read, no line counts.
 */
function outerLines(path: string, text: string) {
  const rust = path.endsWith(".rs");
  const css = /css$|less$/.test(path);
  const script = /\.[cm]?[jt]sx?$/.test(path);
  const outer = [true];
  // What is open: brackets, and "`" for a template around the code in its ${}.
  const open: string[] = [];
  let at = 0;
  let code = "";
  const skip = (to: number) => {
    const end = to < 0 ? text.length : to;
    for (; at < end; at++) if (text[at] === "\n") outer.push(false);
    return to >= 0;
  };
  const template = () => {
    while (at < text.length) {
      if (text[at] === "\\" && text[at + 1] !== "\n") at += 2;
      else if (text[at] === "`") return void at++;
      else if (script && text.startsWith("${", at)) {
        at += 2;
        return void open.push("`");
      } else skip(at + 1);
    }
    open.push("");
  };
  while (at < text.length) {
    const char = text[at] ?? "";
    const next = text[at + 1];
    if (char === "\n") {
      outer.push(!open.length);
      at++;
      continue;
    }
    if (/\s/.test(char)) {
      at++;
      continue;
    }
    if (char === "/" && next === "*") {
      let end = text.indexOf("*/", at + 2);
      // Rust comments can hold others.
      for (let from = at + 2; rust && end >= 0; ) {
        const inner = text.slice(from, end).indexOf("/*");
        if (inner < 0) break;
        from += inner + 2;
        end = text.indexOf("*/", end + 2);
      }
      if (!skip(end < 0 ? end : end + 2)) open.push("");
      continue;
    }
    if (char === "/" && next === "/" && !css) {
      const end = text.indexOf("\n", at);
      at = end < 0 ? text.length : end;
      continue;
    }
    const raw = rust && /^b?r(#*)"/.exec(text.slice(at, at + 20));
    if (raw && !/\w/.test(text[at - 1] ?? "")) {
      const end = text.indexOf('"' + raw[1], at + raw[0].length);
      if (!skip(end < 0 ? end : end + 1 + (raw[1]?.length ?? 0))) open.push("");
      code = '"';
      continue;
    }
    if (text.startsWith('"""', at)) {
      const end = text.indexOf('"""', at + 3);
      if (!skip(end < 0 ? end : end + 3)) open.push("");
      code = '"';
      continue;
    }
    if (char === "`" && !rust && !css) {
      at++;
      template();
      code = '"';
      continue;
    }
    if (char === '"' || char === "'") {
      let end = at + 1;
      while (end < text.length && text[end] !== char) {
        if (text[end] === "\n" && !(rust && char === '"')) break;
        end += text[end] === "\\" ? 2 : 1;
      }
      const closed = text[end] === char;
      // In Rust, 'a is a lifetime unless one character and a quote follow.
      const quoted =
        rust && char === "'"
          ? /^'(?:\\.[^']*|[^\\'\n]{1,2})'/.exec(text.slice(at, at + 14))?.[0]
              .length
          : closed && end + 1 - at;
      if (quoted) skip(at + quoted);
      else if (rust && char === '"') {
        skip(-1);
        open.push("");
      } else if (script) return [];
      else at++;
      code = '"';
      continue;
    }
    if (char === "/" && script) {
      // After e.g. ")" this could be division or a regex containing quotes.
      // Don't guess which subsequent lines are code.
      if (!/[(,=:[!&|?{};\n>]|^$/.test(code)) return [];
      const found = /^\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\//.exec(
        text.slice(at, at + 2000),
      );
      if (!found) return [];
      at += found[0].length;
      code = '"';
      continue;
    }
    if (/[([{]/.test(char)) open.push(char);
    else if (/[)\]}]/.test(char)) {
      const from = open.pop();
      if (char === "}" && from === "`") {
        at++;
        template();
        code = '"';
        continue;
      }
      // Something was read wrong. Stop trusting the rest.
      if (from !== { ")": "(", "]": "[", "}": "{" }[char]) open.push("", "");
    }
    code = char;
    at++;
  }
  return open.length ? [] : outer;
}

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

/** The imports and whole blocks these lines are made of, if they are nothing else. */
function partsOf(lines: Lines) {
  const parts: Lines[] = [];
  for (let at = 0; at < lines.length; ) {
    const line = lines[at] ?? "";
    if (!line.trim() || /^(?:\/\/|#\[.*\]$)/.test(line)) at++;
    else if (line.startsWith("/*")) {
      while (at < lines.length && !lines[at]?.includes("*/")) at++;
      if (at++ === lines.length) return;
    } else {
      const end = isImport(line) ? at + 1 : blockEnd(lines, at);
      if (end === undefined) return;
      parts.push(lines.slice(at, end));
      at = end;
    }
  }
  return parts.length ? parts : undefined;
}

/** The whole blocks one change of a file touches. Undefined when some of it isn't in one. */
function blocksOf(
  path: string,
  before: string,
  after: string,
  edits: string,
  draft: boolean,
) {
  if (!hasBlocks.test(path)) return;
  const from = before.split("\n");
  const to = after.split("\n");
  const outside = outerLines(path, before);
  // An unindented statement inside a function is still part of that function.
  // Use nesting for its boundary, but match the original bytes below.
  const boundaries = draft
    ? from.map((line, i) => (!outside[i] && !closes(line) ? " " + line : line))
    : from;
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
    // A draft is checked against a known saved version. A single statement
    // can be matched directly there without inferring ownership from receipts.
    const statement =
      draft &&
      stop === start + 1 &&
      end === at + 1 &&
      isStatement(from[start] ?? "") &&
      isStatement(to[at] ?? "");
    const alone =
      outside[start] &&
      (statement ||
        (partsOf(from.slice(start, stop)) &&
          (at === end || partsOf(to.slice(at, end)))));
    if (!alone) {
      const block = blockAround(boundaries, start, stop);
      if (!block || !outside[block.start]) return;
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
export async function changesBetween(
  repo: Repo,
  from: string,
  to: string,
  context?: "draft",
) {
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
            context === "draft",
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

/** A line without its indentation or the marks of a comment around it. */
const bare = (line: string) =>
  line.replace(/^\s*(?:(?:\/\/+[!/]?|\/?\*+|#)\s*)?/, "").trimEnd();

/** How often these lines are in the text, also as a part of a comment, a text or a function. */
function copiesOf(lines: Lines, wanted: Lines) {
  const last = wanted.length - 1;
  const text = wanted.map(bare);
  return lines.filter((_, at) =>
    text.every((part, i) => {
      const line = lines[at + i];
      if (line === undefined) return false;
      if (i > 0 && i < last) return line === part;
      if (!last) return line.includes(part);
      return i ? line.startsWith(part) : line.endsWith(part);
    }),
  ).length;
}

// A pasted declaration and an edited original can share a name even
// when only the pasted body still matches.
function declaration(line: string) {
  return /^\s*(?:(?:export|default|async|pub|unsafe|declare)\s+)*(?:function\s*\*?|fn|class|const|let|var)\s+([\w$]+)/.exec(
    line,
  )?.[1];
}

/** The text with every block replaced, if each one is there exactly once, as code. */
function withBlocks(
  path: string,
  text: string,
  blocks: NonNullable<FileChange["blocks"]>,
) {
  const lines = text.split("\n");
  const outside = outerLines(path, text);
  const everywhere = lines.map(bare);
  const names = lines.map(declaration);
  const found: { at: number; stop: number; after: Lines }[] = [];
  for (const { before, after } of blocks) {
    const at = lines.findIndex((_, i) =>
      before.every((line, n) => lines[i + n] === line),
    );
    if (at < 0 || !outside[at]) return;
    if (
      (partsOf(before) ?? [before]).some((p) => {
        const name = declaration(p[0] ?? "");
        return (
          copiesOf(everywhere, p) !== 1 ||
          (name && names.indexOf(name) !== names.lastIndexOf(name))
        );
      })
    )
      return;
    found.push({ at, stop: at + before.length, after });
  }
  found.sort((a, b) => a.at - b.at);
  const result: Lines[] = [];
  let from = 0;
  for (const { at, stop, after } of found) {
    if (at < from) return;
    result.push(lines.slice(from, at), after);
    from = stop;
  }
  return [...result, lines.slice(from)].flat().join("\n");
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
    const expected = withBlocks(path, await textOf(repo, now), blocks);
    if (expected !== (await textOf(repo, next))) return false;
  }
  return true;
}
