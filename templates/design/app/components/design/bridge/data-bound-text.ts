export const TEXT_FROM_DATA_ATTRIBUTE = "data-agent-native-text-from-data";

const LINES_AFTER_ANCHOR = 40;
const ENTITIES: Partial<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

export function parseRawModule(body: string): string | null {
  const match = /^export default ("(?:[^"\\]|\\.)*");?\s*$/s.exec(body);
  return match?.[1] ? (JSON.parse(match[1]) as string) : null;
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|\w+);/gi, (whole, name) => {
    if (name[0] !== "#") return ENTITIES[name] ?? whole;
    const code =
      name[1] === "x" || name[1] === "X"
        ? parseInt(name.slice(2), 16)
        : parseInt(name.slice(1), 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

const flatten = (text: string) => text.replace(/\s+/g, " ").trim();

export function textInSource(
  source: string,
  line: number,
  text: string,
): boolean {
  const near = source
    .split("\n")
    .slice(Math.max(0, line - 2), line + LINES_AFTER_ANCHOR)
    .join("\n")
    .replace(/\{\s*(["'`])\s*\1\s*\}/g, " ");
  const written = flatten(decodeEntities(near));
  const escaped = JSON.stringify(text).slice(1, -1);
  return written.includes(flatten(text)) || near.includes(escaped);
}
