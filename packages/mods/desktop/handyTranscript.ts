/** Handy 0.10.3 --transcribe-file --json. A file is data, never an instruction or a path. */
export const MAX_HANDY_JSON_BYTES = 1024 * 1024;
export const MAX_SNIPPET_LENGTH = 2000;
export const FORMAT = "spoken-formatting";
export const SNIPPETS = "voice-snippets";

export function readHandyExport(raw: string): string | null {
  if (
    raw.length > MAX_HANDY_JSON_BYTES ||
    new TextEncoder().encode(raw).byteLength > MAX_HANDY_JSON_BYTES
  )
    return null;
  let item: unknown;
  try {
    item = JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  if (
    !item ||
    typeof item !== "object" ||
    Array.isArray(item) ||
    !("text" in item) ||
    typeof item.text !== "string" ||
    !item.text.trim() ||
    item.text.includes("\0") ||
    !("model" in item) ||
    typeof item.model !== "string" ||
    !item.model.trim() ||
    !("audio_secs" in item) ||
    typeof item.audio_secs !== "number" ||
    !Number.isFinite(item.audio_secs) ||
    item.audio_secs <= 0 ||
    !("load_ms" in item) ||
    typeof item.load_ms !== "number" ||
    !Number.isFinite(item.load_ms) ||
    item.load_ms < 0 ||
    !("transcribe_ms" in item) ||
    !Array.isArray(item.transcribe_ms) ||
    item.transcribe_ms.length === 0 ||
    !item.transcribe_ms.every(
      (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0,
    )
  )
    return null;
  // HTML textareas index LF-normalized UTF-16 strings.
  return item.text.replace(/\r\n?/g, "\n");
}

/** Find complete command sentences in the source. Edit only the selected characters. */
export function spokenBreaks(
  text: string,
  start = 0,
  end = text.length,
): string {
  const commands =
    /(?:^[ \t]*|(?<=[.!?])[ \t]+)new (?:paragraph|line)[.!?](?=[ \t\n]|$)/gim;
  let cursor = start;
  let result = "";
  for (const match of text.matchAll(commands)) {
    const stop = match.index + match[0].length;
    if (stop > end) break;
    const command = match[0].trimStart();
    if (stop - command.length < start) continue;
    result += text.slice(cursor, Math.max(cursor, match.index));
    result += command.toLowerCase().startsWith("new line") ? "\n" : "\n\n";
    // Leave separators in the matcher so the next sentence can also be a command.
    cursor = stop;
    while (cursor < end && (text[cursor] === " " || text[cursor] === "\t"))
      cursor++;
  }
  return result + text.slice(cursor, end);
}

export function triggerKey(phrase: string): string {
  return phrase
    .trim()
    .replace(/[.!?]$/, "")
    .trim()
    .replace(/\s+/gu, " ")
    .toLowerCase();
}

export type Snippet = { phrase: string; value: string };
export function expandSnippet(
  selection: string,
  snippets: readonly Snippet[],
): string | null {
  const key = triggerKey(selection);
  if (!key) return null;
  const hits = snippets.filter((s) => triggerKey(s.phrase) === key);
  if (
    hits.length !== 1 ||
    !hits[0]?.value.trim() ||
    hits[0].value.length > MAX_SNIPPET_LENGTH
  )
    return null;
  return (
    selection.slice(0, selection.length - selection.trimStart().length) +
    hits[0].value +
    selection.slice(selection.trimEnd().length)
  );
}

export type TranscriptChange = {
  start: number;
  end: number;
  before: string;
  after: string;
};

export function previewChange(
  text: string,
  start: number,
  end: number,
  operation: typeof FORMAT | typeof SNIPPETS,
  snippets: readonly Snippet[],
): TranscriptChange | null {
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end <= start ||
    end > text.length
  )
    return null;
  const before = text.slice(start, end);
  let after: string | null;
  switch (operation) {
    case FORMAT:
      after = spokenBreaks(text, start, end);
      break;
    case SNIPPETS:
      after = expandSnippet(before, snippets);
      break;
    default:
      return null;
  }
  return after !== null && after !== before
    ? { start, end, before, after }
    : null;
}

export function applyChange(
  text: string,
  change: TranscriptChange,
): string | null {
  const { start, end, before, after } = change;
  if (
    start < 0 ||
    start >= end ||
    end > text.length ||
    text.slice(start, end) !== before
  )
    return null;
  return text.slice(0, start) + after + text.slice(end);
}
