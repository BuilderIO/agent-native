// Two published mods often add a line at the same place, such as a menu item or an
// import. Git refuses that. Both can stay when each addition is complete on its own.
// Only published patches on the original source get here, never a person's own lines.

type Edit = { at: number; end: number; added: string[] };

/** The edits of a zero-context diff, as positions in the original lines. */
export function editsOf(diff: string): Edit[] {
  const edits: Edit[] = [];
  let removed = 0;
  let added = 0;
  for (const line of diff.split("\n")) {
    const edit = edits.at(-1);
    if (edit && removed && line.startsWith("-")) removed--;
    else if (edit && added && line.startsWith("+")) {
      added--;
      edit.added.push(line.slice(1));
    } else {
      const hunk = /^@@ -(\d+)(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(line);
      if (!hunk) continue;
      removed = Number(hunk[2] ?? 1);
      added = Number(hunk[3] ?? 1);
      const at = Number(hunk[1]) - (removed ? 1 : 0);
      edits.push({ at, end: at + removed, added: [] });
    }
  }
  return edits;
}

function rebuild(lines: readonly string[], edits: readonly Edit[]) {
  const out: string[] = [];
  let at = 0;
  for (const edit of edits) {
    out.push(...lines.slice(at, edit.at), ...edit.added);
    at = edit.end;
  }
  return [...out, ...lines.slice(at)].join("\n");
}

const inserts = (edit: Edit) => edit.at === edit.end;

/** Repeated lines, such as a blank one or a closing bracket, let one insertion read several ways. */
function readings(edit: Edit, lines: readonly string[]) {
  const found = [edit];
  let { at, added } = edit;
  for (;;) {
    const line = lines[at - 1];
    if (line === undefined || line !== added.at(-1)) break;
    added = [line, ...added.slice(0, -1)];
    at--;
    found.push({ at, end: at, added });
  }
  ({ at, added } = edit);
  // What follows the last newline is not a line.
  while (at < lines.length - 1) {
    const line = lines[at];
    if (line === undefined || line !== added[0]) break;
    added = [...added.slice(1), line];
    at++;
    found.push({ at, end: at, added });
  }
  return found;
}

const script = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const words = (text: string) => text.match(/[\w$]+/g) ?? [];

/** The text without what is in strings and comments, so brackets and commas can be counted. */
function bare(path: string, text: string) {
  const skipped = path.endsWith(".rs")
    ? /\/\/.*|\/\*[^]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])'/g
    : /\/\/.*|\/\*[^]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g;
  return text.replace(skipped, (part) => (part.startsWith("/") ? "" : '""'));
}

function nesting(text: string) {
  let depth = 0;
  let top = "";
  for (const char of text) {
    if (")]}".includes(char)) depth--;
    if (depth < 0) return;
    if (!depth) top += char;
    if ("([{".includes(char)) depth++;
  }
  return { depth, top };
}

/** The list or object a new entry goes into, if it isn't arguments or a pattern read by position. */
function takesEntries(
  path: string,
  before: string,
  after: string,
): "[" | "{" | undefined {
  const text = bare(path, before).trimEnd();
  if (!/[,[{]$/.test(text) || /(?:\/\/|\/\*).*$/.test(before.trimEnd())) return;
  let depth = 0;
  for (let at = text.length - 1; at >= 0; at--) {
    const char = text[at] ?? "";
    if (")]}".includes(char)) depth++;
    if (!"([{".includes(char) || depth-- > 0) continue;
    // The entries of a plain enum are numbered by their position.
    if (char !== "[")
      return char === "{" && !/\benum [\w$]+$/.test(text.slice(0, at).trimEnd())
        ? "{"
        : undefined;
    const rest = bare(path, after);
    let open = 1;
    let end = 0;
    while (end < rest.length && open) {
      if ("([{".includes(rest[end] ?? "")) open++;
      if (")]}".includes(rest[end] ?? "")) open--;
      end++;
    }
    return !open &&
      /(?:[=:([,?]|=>|\breturn|\bdefault)$|^$/.test(
        text.slice(0, at).trimEnd(),
      ) &&
      !/^\s*(?:=(?!=)|(?::[^,;]*)?[,\s\w}\])]*(?:=(?![=>])|\)\s*(?::[^=]*)?(?:=>|\{))|\sof\b)/.test(
        rest.slice(end),
      )
      ? "["
      : undefined;
  }
  return;
}

/** Whether code is one declaration, by its text outside brackets. A second one would hide its name. */
const isSingle = (kind: string, top: string) =>
  /^(?:const|let|type|static)$/.test(kind)
    ? /^[^;]*;?$/.test(top)
    : /^[^{};]*(?:\{\};?|;)$/.test(top);

/** What identifies one entry of a list or object. Nothing when only running the code would tell. */
function entryNames(path: string, piece: string, into: "[" | "{") {
  if (into === "{") {
    // A computed key or a spread can stand for any name. Outside these two languages a bare
    // word is a variable too.
    const key =
      /^(?:"([^"\\]*)"|'([^'\\]*)'|([A-Za-z_$][\w$]*|[1-9]\d*|0))(?=\s*[:(,])/.exec(
        piece,
      );
    const bareKey = script.test(path) || /\.(?:[jt]sx|rs)$/.test(path);
    const name = key?.[1] ?? key?.[2] ?? (bareKey ? key?.[3] : undefined);
    return name === undefined ? undefined : [name];
  }
  // A pair, as a Map takes them. The first value is its key.
  if (piece.startsWith("[")) {
    const key = /^\[\s*(?:"([^"\\]*)"|'([^'\\]*)')\s*,/.exec(piece);
    const name = key?.[1] ?? key?.[2];
    return name === undefined ? undefined : [name];
  }
  if (piece.startsWith("{")) {
    const names = [piece];
    for (const [, field, value = ""] of piece.matchAll(
      /["']?\b(id|key|name|path|command)\b["']?\s*:\s*("[^"\\]*"|'[^'\\]*'|\d+\b|)/g,
    )) {
      if (!value) return;
      names.push(`${field} ${value.replace(/["']/g, "")}`);
    }
    return names;
  }
  const word = /^(?:"[^"\\]*"|'[^'\\]*'|[\w$.-]+)(?=\s*[:(!,]|$)/.exec(piece);
  return word ? [word[0].replace(/["']/g, "")] : undefined;
}

/**
 * The names one complete piece of code introduces. Only kinds that mean the same with
 * another one beside them are known. Everything else gives nothing, and stays refused.
 */
function introduces(path: string, piece: string, into: "[" | "{" | undefined) {
  const top = nesting(bare(path, piece))?.top;
  if (top === undefined) return;
  if (script.test(path)) {
    const from =
      /^import (?:type )?(?:([^"']+) from )?(["'])([^"']+)\2;?$/.exec(
        piece.replace(/\s+/g, " "),
      );
    if (from)
      return [
        "from " + from[3],
        ...words(from[1] ?? "").filter((w) => !["as", "type"].includes(w)),
      ];
    const declared =
      /^(?:export )?(const|let|(?:async )?function|class|interface|type) ([\w$]+)/.exec(
        piece,
      );
    if (declared?.[2])
      return /[;})\]\w"'`]$/.test(piece) &&
        isSingle(declared[1] ?? "", top) &&
        !(/^(?:const|let)$/.test(declared[1] ?? "") && top.includes(","))
        ? [declared[2]]
        : undefined;
  }
  if (
    /\.[jt]sx$/.test(path) &&
    !piece.endsWith(",") &&
    (/^<([\w.]+)(?:\s[^<]*)?\/>$/.test(piece) ||
      /^<([\w.]+)(?:\s[^<>]*)?>[^<]*<\/\1>$/.test(piece) ||
      /^\{[^]+&& (?:\([^]+\)|<[^]+>)\}$/.test(piece))
  )
    return [piece];
  if (path.endsWith(".rs")) {
    const use = /^(?:pub )?use ([^;]+);$/.exec(piece);
    // `a::{B, c::D}` brings in B and D.
    const leaves = use?.[1]?.match(/\w+(?!\w|\s*::)/g);
    // `a::{self, B}` brings in a itself.
    const parents = leaves?.includes("self")
      ? (use?.[1]?.match(/\w+(?=\s*::)/g) ?? [])
      : [];
    if (leaves && !use?.[1]?.includes("*")) return [...leaves, ...parents];
    const item =
      /^(?:pub(?:\([\w: ]+\))? )?(mod|(?:async )?fn|struct|enum|const|static) (\w+)/.exec(
        piece,
      );
    if (item?.[2])
      return /[;}]$/.test(piece) && isSingle(item[1] ?? "", top)
        ? [item[2]]
        : undefined;
  }
  if (/\.s?css$/.test(path)) {
    const rule = /^([.#:][^{};]*) \{[^]*\}$/.exec(piece);
    return rule?.[1] && isSingle("rule", top)
      ? rule[1].split(",").map((selector) => selector.trim())
      : undefined;
  }
  // One entry of a list or object. The comma keeps it apart from the next one.
  return into && /^[^,;]*,$/.test(top)
    ? entryNames(path, piece, into)
    : undefined;
}

/** What an addition introduces, and how deep it sits, when all of it is complete pieces. */
function pieces(
  path: string,
  added: readonly string[],
  before: string,
  after: string,
) {
  const found: string[] = [];
  const indents = new Set<number>();
  const into = takesEntries(path, before, after);
  let piece = "";
  for (const raw of added) {
    const line = raw.trim();
    if (!line) continue;
    if (!piece) indents.add(raw.length - raw.trimStart().length);
    piece += (piece && "\n") + line;
    const depth = nesting(bare(path, piece))?.depth;
    if (depth === undefined) return;
    if (depth) continue;
    const names = introduces(path, piece, into);
    if (!names) return;
    found.push(...names);
    piece = "";
  }
  if (piece || indents.size !== 1) return;
  return { found, indent: [...indents][0] };
}

/**
 * Both changes of one file, or nothing when they can't be told apart. `current` holds
 * the mods that come first, so an addition at the same place goes after theirs.
 */
export function shareAPlace(
  path: string,
  original: string,
  current: { text: string; diff: string },
  target: { text: string; diff: string },
): string | undefined {
  const lines = original.split("\n");
  const ours = editsOf(current.diff);
  const theirs = editsOf(target.diff);
  // Unreadable text, or a missing last newline, is not a plain list of lines.
  if (
    [original, current.text, target.text].some(
      (text) => /[\0�]/.test(text) || !text.endsWith("\n"),
    ) ||
    rebuild(lines, ours) !== current.text ||
    rebuild(lines, theirs) !== target.text
  )
    return;
  const edits = [...ours];
  const moved: Edit[] = [];
  for (const edit of theirs) {
    for (const other of ours) {
      if (other.at > edit.end || edit.at > other.end) continue;
      if (inserts(other) && inserts(edit)) continue;
      // An added line beside a rewritten one keeps its side. Beside a deleted one it can't.
      const rewritten = inserts(other) ? edit : other;
      if (inserts(other) === inserts(edit) || !rewritten.added.length) return;
      if (other.at < edit.end && edit.at < other.end) return;
    }
    // Two insertions share a place when some reading of each puts them there.
    const pairs = (shared: Edit) =>
      readings(shared, lines).flatMap((a) =>
        readings(edit, lines)
          .filter((b) => a.at === b.at)
          .map((b) => [a, b] as const),
      );
    const at = inserts(edit)
      ? edits.findIndex((shared) => inserts(shared) && pairs(shared).length)
      : -1;
    const shared = edits[at];
    if (!shared) {
      edits.push(edit);
      continue;
    }
    const joined = pairs(shared).find(([a, b]) => {
      const around = [lines.slice(0, a.at), lines.slice(a.at)] as const;
      const [before, after] = around.map((part) => part.join("\n"));
      const one = pieces(path, a.added, before ?? "", after ?? "");
      const two = pieces(path, b.added, before ?? "", after ?? "");
      return (
        one &&
        two &&
        one.indent === two.indent &&
        !two.found.some((name) => one.found.includes(name))
      );
    });
    if (!joined) return;
    const [a, b] = joined;
    edits[at] = { ...a, added: [...a.added, ...b.added] };
    const places = [a.at, shared.at, edit.at];
    moved.push({
      at: Math.min(...places),
      end: Math.max(...places),
      added: [],
    });
  }
  // Nothing the two additions moved across may have changed.
  if (
    moved.some((span) =>
      edits.some(
        (edit) => !inserts(edit) && edit.at < span.end && span.at < edit.end,
      ),
    )
  )
    return;
  edits.sort((a, b) => a.at - b.at || a.end - b.end);
  return rebuild(lines, edits);
}
