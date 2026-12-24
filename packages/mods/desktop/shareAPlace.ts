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

// The kinds of addition that mean the same with another one beside them. Each names what
// it adds, so two of the same name are never joined. Everything else stays refused.
const script = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const kinds: { files: RegExp; starts: RegExp; ends: RegExp }[] = [
  {
    files: script,
    starts: /^import (?:type )?(?:.+ from )?(["'].+["']);?$/,
    ends: /["'];?$/,
  },
  {
    files: script,
    starts:
      /^(?:export )?(?:const|let|(?:async )?function|class|interface|type) (\w+)/,
    ends: /[;})\]\w"'`]$/,
  },
  {
    files: /\.[jt]sx$/,
    starts: /^(<\w.*|\{.+)$/,
    ends: /(?:\/>|<\/[\w.]+>|\)\})$/,
  },
  {
    files: /\.rs$/,
    starts:
      /^(?:pub(?:\([\w: ]+\))? )?(?:mod|(?:async )?fn|struct|enum|const|static) (\w+)/,
    ends: /[;}]$/,
  },
  { files: /\.rs$/, starts: /^(?:pub )?use (.+);$/, ends: /;$/ },
  { files: /\.s?css$/, starts: /^([.#:]\S.*) \{$/, ends: /^\}$/ },
];
// One entry of a list or object. The comma keeps it apart from the next one.
const entry = /^(?:(["']?[\w$.-]+["']?)(?::.*|\(.*|!\(.*)?|([{[].*)),?$/;

/** What `added` puts between two lines, or nothing when it could need or change what is around it. */
function names(path: string, added: readonly string[], before: string) {
  const found: string[] = [];
  const indents = new Set<number>();
  let depth = 0;
  let first = "";
  for (const raw of added) {
    const line = raw.trim();
    if (!line) continue;
    if (!depth) {
      first = line;
      indents.add(raw.length - raw.trimStart().length);
    }
    for (const char of line)
      if ("([{".includes(char)) depth++;
      else if (")]}".includes(char) && --depth < 0) return;
    // A tag can span lines without a bracket.
    if (depth || (/^<\w/.test(first) && !/(?:\/>|<\/[\w.]+>)$/.test(line)))
      continue;
    const kind = kinds.find(
      ({ files, starts, ends }) =>
        files.test(path) && starts.test(first) && ends.test(line),
    );
    const name =
      kind?.starts.exec(first)?.[1] ??
      (line.endsWith(",") &&
      /(?:^|[^/]\s*)[,[{(]$/.test(before) &&
      !/\/[/*]/.test(before + first + line)
        ? entry.exec(first)?.slice(1).find(Boolean)
        : undefined);
    if (!name) return;
    found.push(name);
    first = "";
  }
  if (depth || first || indents.size !== 1) return;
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
      const before = lines.slice(0, a.at).findLast((line) => line.trim());
      const one = names(path, a.added, before?.trim() ?? "");
      const two = names(path, b.added, before?.trim() ?? "");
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
