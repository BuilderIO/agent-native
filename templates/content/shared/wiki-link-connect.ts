import {
  type DocumentTextEdit,
  resolveDocumentTextEdits,
} from "./document-text-edits.js";
import { nfmToDoc, type PMDoc, type PMNode } from "./nfm.js";
import { wikiNameKeyOfHref } from "./page-links-in-body.js";
import { pendingWikiTarget } from "./wiki-link-href.js";

export interface ConnectedWikiLinks {
  edits: DocumentTextEdit[];
  links: number;
  body: string;
}

const FIRST_PAD = 8;

export function connectedWikiLinkEdits(
  body: string,
  pageHref: (nameKey: string) => string | null,
): ConnectedWikiLinks | null {
  const swaps = new Map<string, string>();
  const before = nfmToDoc(body);
  visitLinks(before, (href) => {
    if (swaps.has(href)) return;
    const key = wikiNameKeyOfHref(href);
    const page = key ? pageHref(key) : null;
    const target = pendingWikiTarget(href);
    if (!page || !target) return;
    const fragment = target.heading
      ? `#${encodeURIComponent(target.heading)}`
      : "";
    swaps.set(href, page + fragment);
  });
  if (!swaps.size) return null;

  const ranges: Array<{ start: number; end: number; replace: string }> = [];
  const written = new RegExp(
    `\\]\\(<?(?:${[...swaps.keys()].map(escapeRegExp).join("|")})(?=>?[\\s)])`,
    "g",
  );
  for (const match of body.matchAll(written)) {
    const opening = match[0].startsWith("](<") ? 3 : 2;
    const href = match[0].slice(opening);
    const replace = swaps.get(href);
    if (replace === undefined) continue;
    const start = match.index + opening;
    ranges.push({ start, end: start + href.length, replace });
  }
  if (!ranges.length) return null;
  const after = applyRanges(body, ranges);
  if (!sameDoc(withHrefs(before, swaps), nfmToDoc(after))) return null;

  const edits = uniqueEdits(body, ranges);
  const resolved = resolveDocumentTextEdits(body, edits);
  if (!resolved.ok || resolved.content !== after) return null;
  return { edits, links: ranges.length, body: after };
}

function visitLinks(doc: PMDoc, visit: (href: string) => void) {
  const walk = (node: PMNode) => {
    for (const mark of node.marks ?? []) {
      const href = mark.attrs?.href;
      if (mark.type === "link" && typeof href === "string") visit(href);
    }
    for (const child of node.content ?? []) walk(child);
  };
  for (const node of doc.content) walk(node);
}

function withHrefs(doc: PMDoc, swaps: ReadonlyMap<string, string>): PMDoc {
  const swap = (node: PMNode): PMNode => ({
    ...node,
    ...(node.marks
      ? {
          marks: node.marks.map((mark) => {
            const href = mark.attrs?.href;
            const next =
              mark.type === "link" && typeof href === "string"
                ? swaps.get(href)
                : undefined;
            return next
              ? { ...mark, attrs: { ...mark.attrs, href: next } }
              : mark;
          }),
        }
      : {}),
    ...(node.content ? { content: node.content.map(swap) } : {}),
  });
  return { ...doc, content: doc.content.map(swap) };
}

function sameDoc(left: PMDoc, right: PMDoc): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function applyRanges(
  source: string,
  ranges: ReadonlyArray<{ start: number; end: number; replace: string }>,
): string {
  let out = "";
  let at = 0;
  for (const range of ranges) {
    out += source.slice(at, range.start) + range.replace;
    at = range.end;
  }
  return out + source.slice(at);
}

function uniqueEdits(
  source: string,
  ranges: ReadonlyArray<{ start: number; end: number; replace: string }>,
): DocumentTextEdit[] {
  const windows = ranges.map((range) => {
    for (let pad = FIRST_PAD; ; pad *= 2) {
      const start = Math.max(0, range.start - pad);
      const end = Math.min(source.length, range.end + pad);
      const find = source.slice(start, end);
      const whole = start === 0 && end === source.length;
      if (whole || source.indexOf(find, source.indexOf(find) + 1) === -1) {
        return { start, end, ranges: [range] };
      }
    }
  });
  const joined: typeof windows = [];
  let last: (typeof windows)[number] | undefined;
  for (const window of windows.sort(
    (left, right) => left.start - right.start,
  )) {
    if (last && window.start <= last.end) {
      last.end = Math.max(last.end, window.end);
      last.ranges.push(...window.ranges);
    } else {
      last = { ...window, ranges: [...window.ranges] };
      joined.push(last);
    }
  }
  return joined.map((window) => ({
    find: source.slice(window.start, window.end),
    replace: applyRanges(
      source.slice(window.start, window.end),
      [...window.ranges]
        .sort((left, right) => left.start - right.start)
        .map((range) => ({
          start: range.start - window.start,
          end: range.end - window.start,
          replace: range.replace,
        })),
    ),
  }));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
