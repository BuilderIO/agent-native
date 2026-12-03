export interface DocumentBodyHeading {
  level: number;
  text: string;
  offset: number;
}

export interface DocumentBodyPage {
  offset: number;
  nextOffset?: number;
  totalChars: number;
  omittedHeadings?: number;
  note: string;
}

export interface DocumentBodyRead {
  content: string;
  contentPage?: DocumentBodyPage;
  headings?: DocumentBodyHeading[];
}

const HEADING_TEXT_CHARS = 200;
const MIN_PAGE_CHARS = 2_000;

export function resultChars(value: unknown): number {
  return JSON.stringify(value, null, 2).length;
}

function isInsideSurrogatePair(text: string, index: number): boolean {
  const previous = text.charCodeAt(index - 1);
  const current = text.charCodeAt(index);
  return (
    previous >= 0xd800 &&
    previous <= 0xdbff &&
    current >= 0xdc00 &&
    current <= 0xdfff
  );
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const end = isInsideSurrogatePair(text, max) ? max - 1 : max;
  return `${text.slice(0, end)}…`;
}

function escapedChars(text: string): number {
  return JSON.stringify(text).length - 2;
}

function lineEndAfter(body: string, from: number): number {
  const newline = body.indexOf("\n", from);
  return newline === -1 ? body.length : newline + 1;
}

export function documentBodyHeadings(body: string): DocumentBodyHeading[] {
  const headings: DocumentBodyHeading[] = [];
  let fence: string | null = null;
  for (let lineStart = 0; lineStart < body.length; ) {
    const lineEnd = lineEndAfter(body, lineStart);
    const line = body.slice(lineStart, lineEnd).replace(/\r?\n$/, "");
    const fenceMarker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (fenceMarker) {
      if (fence === null) fence = fenceMarker;
      else if (
        fenceMarker[0] === fence[0] &&
        fenceMarker.length >= fence.length
      ) {
        fence = null;
      }
    } else if (fence === null) {
      const [, hashes, text] = /^(#{1,6})[ \t]+(.*\S)/.exec(line) ?? [];
      if (hashes && text) {
        headings.push({
          level: hashes.length,
          text: clip(text.trim(), HEADING_TEXT_CHARS),
          offset: lineStart,
        });
      }
    }
    lineStart = lineEnd;
  }
  return headings;
}

export function fitHeadings(
  headings: DocumentBodyHeading[],
  maxChars: number,
): { headings: DocumentBodyHeading[]; omitted: number } {
  const fits = (list: DocumentBodyHeading[]) =>
    resultChars({ headings: list }) <= maxChars;
  if (fits(headings)) return { headings, omitted: 0 };
  const levels = [...new Set(headings.map((heading) => heading.level))].sort(
    (a, b) => a - b,
  );
  for (const deepest of levels.slice(0, -1).reverse()) {
    const kept = headings.filter((heading) => heading.level <= deepest);
    if (fits(kept)) {
      return { headings: kept, omitted: headings.length - kept.length };
    }
  }
  const top = headings.filter((heading) => heading.level === levels[0]);
  let low = 0;
  let high = top.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (fits(top.slice(0, mid))) low = mid;
    else high = mid - 1;
  }
  return { headings: top.slice(0, low), omitted: headings.length - low };
}

function pageEnd(body: string, offset: number, budget: number): number {
  let used = 0;
  let lineStart = offset;
  while (lineStart < body.length) {
    const lineEnd = lineEndAfter(body, lineStart);
    const lineChars = escapedChars(body.slice(lineStart, lineEnd));
    if (used + lineChars > budget) break;
    used += lineChars;
    lineStart = lineEnd;
  }
  if (lineStart > offset) return lineStart;
  const line = body.slice(offset, lineEndAfter(body, offset));
  let low = 1;
  let high = line.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (escapedChars(line.slice(0, mid)) <= budget) low = mid;
    else high = mid - 1;
  }
  let end = offset + low;
  if (end < body.length && isInsideSurrogatePair(body, end)) {
    end += low === 1 ? 1 : -1;
  }
  return end;
}

interface PageShape {
  documentId: string;
  maxChars: number;
  offset: number;
  end: number;
  body: string;
  headings: "listed" | "none" | "earlier";
  omittedHeadings: number;
}

const HEADING_CLAUSE: Record<PageShape["headings"], string> = {
  listed:
    ", or with a heading's offset from headings to read from that heading",
  none: "",
  earlier:
    ", or with a heading's offset from the first read's headings to read from that heading",
};

function pageNote(input: PageShape): string {
  const { documentId, maxChars, offset, end, body } = input;
  const span = `characters ${offset}-${end} of the document's ${body.length}-character body`;
  const position =
    end < body.length
      ? `To stay within ${maxChars} characters, content holds ${span}, ending ${body[end - 1] === "\n" ? "at a line break" : "partway through a line"}. ` +
        `Call get-document with id ${documentId} and offset ${end} to read on${HEADING_CLAUSE[input.headings]}.`
      : `content holds ${span}, through its end.`;
  const omitted =
    input.omittedHeadings > 0
      ? ` To fit, headings leaves out ${input.omittedHeadings} of the body's headings, the deepest first.`
      : "";
  return (
    `${position}${omitted} ` +
    "revision and contentHash cover the whole body, so edit-document's find and replace can use text from any part of it. " +
    "If revision differs between reads, the document changed: read again from offset 0."
  );
}

function page(shape: PageShape): DocumentBodyPage {
  return {
    offset: shape.offset,
    ...(shape.end < shape.body.length ? { nextOffset: shape.end } : {}),
    totalChars: shape.body.length,
    ...(shape.omittedHeadings > 0
      ? { omittedHeadings: shape.omittedHeadings }
      : {}),
    note: pageNote(shape),
  };
}

export function pageDocumentBody(input: {
  documentId: string;
  body: string;
  offset: number;
  maxChars: number;
  measure: (read: DocumentBodyRead) => number;
}): DocumentBodyRead {
  const { documentId, body, offset, maxChars, measure } = input;
  if (offset === 0) {
    const whole = { content: body };
    if (measure(whole) <= maxChars) return whole;
  }
  const fitted =
    offset === 0
      ? fitHeadings(documentBodyHeadings(body), Math.floor(maxChars / 4))
      : undefined;
  const headings = fitted?.headings.length ? fitted.headings : undefined;
  const shape = (end: number): PageShape => ({
    documentId,
    maxChars,
    offset,
    end,
    body,
    headings: headings ? "listed" : fitted ? "none" : "earlier",
    omittedHeadings: fitted?.omitted ?? 0,
  });
  const withPage = (end: number): DocumentBodyRead => ({
    ...(headings ? { headings } : {}),
    contentPage: page(shape(end)),
    content: body.slice(offset, end),
  });
  const base = measure({ ...withPage(body.length - 1), content: "" });
  let read = withPage(
    pageEnd(body, offset, Math.max(maxChars - base, MIN_PAGE_CHARS)),
  );
  for (let attempt = 0; attempt < 4; attempt++) {
    const measured = measure(read);
    if (measured <= maxChars) break;
    const used = escapedChars(read.content);
    const room = Math.max(maxChars - base, 0);
    const budget = Math.max(
      Math.floor((used * room) / Math.max(measured - base, 1)),
      MIN_PAGE_CHARS,
    );
    if (budget >= used) break;
    read = withPage(pageEnd(body, offset, budget));
  }
  return read;
}
