import { canonicalizeNfm, docToNfm, nfmToDoc, type PMNode } from "./nfm";
import {
  suggestionFormattingSourceSlice,
  suggestionSourceAlignment,
} from "./suggestion-formatting";
import { resolveMarkdownSuggestionRange } from "./suggestion-rebase";

export type SuggestionPresentationContext = {
  source: string;
  from: number;
  to: number;
};

export type SuggestionPresentationNode =
  | { type: "text"; value: string }
  | { type: "indent"; value: string }
  | { type: "block"; value: string }
  | { type: "lineBreak" }
  | {
      type: "strong" | "emphasis" | "strike" | "code" | "underline";
      children: SuggestionPresentationNode[];
    }
  | {
      type: "link";
      children: SuggestionPresentationNode[];
      url: string;
    };

export function suggestionAnchorText(content: string): string {
  let result = "";
  let index = 0;
  while (index < content.length) {
    if (content[index] === "\\" && index + 1 < content.length) {
      result += content.slice(index, index + 2);
      index += 2;
      continue;
    }
    if (content[index] === "`") {
      const delimiter = /^`+/.exec(content.slice(index))![0];
      let end = index + delimiter.length;
      let close = -1;
      while (end < content.length) {
        const candidate = content.indexOf(delimiter, end);
        if (candidate < 0) break;
        const run = /^`+/.exec(content.slice(candidate))![0];
        if (run.length === delimiter.length) {
          close = candidate + run.length;
          break;
        }
        end = candidate + run.length;
      }
      if (close >= 0) {
        result += content.slice(index, close);
        index = close;
        continue;
      }
    }
    const hardBreak = /^<br\/?>/.exec(content.slice(index));
    if (hardBreak) {
      result += "\n";
      index += hardBreak[0].length;
    } else {
      result += content[index];
      index += 1;
    }
  }
  return result;
}

export function suggestionTextForDisplay(content: string): string {
  const text = suggestionAnchorText(content);
  if (/^\s+$/.test(text)) {
    return text.replace(/ /g, "·").replace(/\t/g, "⇥").replace(/\n/g, "↵");
  }
  return text.replace(/\n/g, "↵");
}

function presentationNode(
  node: PMNode,
  restore: (text: string) => string,
): SuggestionPresentationNode[] {
  let children: SuggestionPresentationNode[] =
    node.text === undefined
      ? (node.content?.flatMap((child) => presentationNode(child, restore)) ??
        [])
      : [{ type: "text", value: restore(node.text) }];
  if (node.text === undefined && !node.content?.length) {
    children = [
      {
        type: "text",
        value: restore(docToNfm({ type: "doc", content: [node] })),
      },
    ];
  }
  for (const mark of node.marks ?? []) {
    if (mark.type === "bold") children = [{ type: "strong", children }];
    if (mark.type === "italic") children = [{ type: "emphasis", children }];
    if (mark.type === "strike") children = [{ type: "strike", children }];
    if (mark.type === "code") children = [{ type: "code", children }];
    if (
      mark.type === "underline" ||
      (mark.type === "notionSpan" &&
        (mark.attrs?.underline === "true" || mark.attrs?.underline === true))
    )
      children = [{ type: "underline", children }];
    if (mark.type === "link" && typeof mark.attrs?.href === "string") {
      children = [{ type: "link", children, url: mark.attrs.href }];
    }
  }
  return children;
}

function stripInlineContext(
  nodes: SuggestionPresentationNode[],
  context: string,
): SuggestionPresentationNode[] {
  let stripped = false;
  const stripNode = (
    node: SuggestionPresentationNode,
  ): SuggestionPresentationNode | null => {
    if (stripped) return node;
    if (node.type === "text") {
      if (!node.value.startsWith(context)) return node;
      stripped = true;
      const value = node.value.slice(context.length);
      return value ? { type: "text", value } : null;
    }
    if (
      node.type === "indent" ||
      node.type === "block" ||
      node.type === "lineBreak"
    )
      return node;
    const children = node.children.flatMap((child) => {
      const strippedChild = stripNode(child);
      return strippedChild ? [strippedChild] : [];
    });
    return { ...node, children };
  };
  const result = nodes.flatMap((node) => {
    const strippedNode = stripNode(node);
    return strippedNode ? [strippedNode] : [];
  });
  if (!stripped) {
    throw new Error("Suggestion inline parsing lost its context marker");
  }
  return result;
}

/** Where each link in presented suggestion text points. */
export function suggestionLinkDestinations(
  nodes: readonly SuggestionPresentationNode[],
): string[] {
  return nodes.flatMap((node) =>
    node.type === "link"
      ? [node.url, ...suggestionLinkDestinations(node.children)]
      : "children" in node
        ? suggestionLinkDestinations(node.children)
        : [],
  );
}

export function suggestionTextPresentation(
  content: string,
): SuggestionPresentationNode[] {
  const display = suggestionTextForDisplay(content);
  if (
    /^(`{3,})[^\r\n]*\r?\n[\s\S]*\r?\n\1[ \t]*(?:\r?\n[ \t]*)?$/.test(content)
  ) {
    return [{ type: "text", value: display }];
  }
  const trailing = display.match(/[ \t]+$/)?.[0] ?? "";
  const literals: string[] = [];
  let prefix = "suggestionliteralbreak";
  while (display.includes(prefix)) prefix += "z";
  const protectedDisplay = (
    trailing ? display.slice(0, -trailing.length) : display
  ).replace(
    /!\[|<br\/?>/g,
    (literal) => `<${prefix}${literals.push(literal) - 1}>`,
  );
  const restore = (text: string) =>
    text.replace(
      new RegExp(`<${prefix}(\\d+)>`, "g"),
      (_token, index: string) => literals[Number(index)]!,
    );
  let context = "suggestioninlinecontext";
  while (protectedDisplay.includes(context)) context += "z";
  const doc = nfmToDoc(`${context}${protectedDisplay}`);
  const nodes = stripInlineContext(
    doc.content.flatMap((node) => presentationNode(node, restore)),
    context,
  );
  if (trailing) nodes.push({ type: "text", value: trailing });
  return nodes;
}

// Each suggestion is presented from its own copy of the Page, and the editor
// asks again on every highlight rebuild, so recent Pages keep their results.
// Each Page keeps its 256 most recent ranges: while a suggestion is being
// drafted its Page stays the same and its range keeps changing.
const presentationsBySource = new Map<
  string,
  Map<string, SuggestionPresentationNode[] | null>
>();

export function suggestionTextPresentationForSource(
  content: string,
  context: SuggestionPresentationContext,
): SuggestionPresentationNode[] | null {
  const key = `${context.from}:${context.to}:${content}`;
  let known = presentationsBySource.get(context.source);
  if (known) {
    presentationsBySource.delete(context.source);
    presentationsBySource.set(context.source, known);
    if (known.has(key)) {
      const presentation = known.get(key)!;
      known.delete(key);
      known.set(key, presentation);
      return presentation;
    }
  } else {
    if (presentationsBySource.size >= 128)
      presentationsBySource.delete(presentationsBySource.keys().next().value!);
    known = new Map();
    presentationsBySource.set(context.source, known);
  }
  const presentation = computeSuggestionTextPresentationForSource(
    content,
    context,
  );
  if (known.size >= 256) known.delete(known.keys().next().value!);
  known.set(key, presentation);
  return presentation;
}

function computeSuggestionTextPresentationForSource(
  content: string,
  context: SuggestionPresentationContext,
): SuggestionPresentationNode[] | null {
  if (context.source.slice(context.from, context.to) !== content) return null;
  if (content.length === 0 && context.from === context.to) return [];
  const canonicalSource = canonicalizeNfm(context.source);
  const canonicalRange =
    resolveMarkdownSuggestionRange(canonicalSource, {
      before: { markdown: context.source, changedText: content },
      after: { markdown: context.source, changedText: content },
      anchor: {
        from: context.from,
        to: context.to,
        prefix: context.source.slice(
          Math.max(0, context.from - 32),
          context.from,
        ),
        suffix: context.source.slice(context.to, context.to + 32),
      },
    }) ?? alignedRange(context);
  if (!canonicalRange) return null;
  const parts = suggestionFormattingSourceSlice(
    canonicalSource,
    canonicalRange.from,
    canonicalRange.to,
  );
  if (!parts) return null;
  const whitespaceOnly =
    parts.some((part) => part.type !== "text" || part.text.length > 0) &&
    parts.every((part) => part.type !== "text" || /^\s*$/.test(part.text));
  const visibleText = (text: string) =>
    (whitespaceOnly
      ? text.replace(/ /g, "·").replace(/\t/g, "⇥")
      : text
    ).replace(/\n/g, "↵");
  // A line break beside text breaks the line; on its own it stays a visible ↵.
  const breaksLines = parts.some(
    (part) => part.type === "text" && /\S/.test(part.text),
  );
  return parts.flatMap((part): SuggestionPresentationNode[] =>
    part.type === "indent" || part.type === "block"
      ? [{ type: part.type, value: part.text }]
      : part.type === "break"
        ? [
            breaksLines
              ? { type: "lineBreak" }
              : { type: "text", value: part.text },
          ]
        : presentationNode(
            { type: "text", text: visibleText(part.text), marks: part.marks },
            (text) => text,
          ),
  );
}

function alignedRange(context: SuggestionPresentationContext) {
  const alignment = suggestionSourceAlignment(context.source);
  const from = alignment?.map(context.from, "stored");
  const to = alignment?.map(context.to, "stored");
  return typeof from === "number" && typeof to === "number" && from <= to
    ? { from, to }
    : null;
}

function presentedText(node: SuggestionPresentationNode): string {
  if (node.type === "lineBreak") return "\n";
  if ("value" in node) return node.value;
  return node.children.map(presentedText).join("");
}

export function suggestionPresentationLength(
  nodes: readonly SuggestionPresentationNode[],
): number {
  return nodes.map(presentedText).join("").length;
}

function slicePresentation(
  nodes: readonly SuggestionPresentationNode[],
  from: number,
  to: number,
  resumesAt = Infinity,
): SuggestionPresentationNode[] {
  const sliced: SuggestionPresentationNode[] = [];
  let offset = 0;
  for (const node of nodes) {
    const start = offset;
    const length = presentedText(node).length;
    offset += length;
    if (start + length <= from || start >= to) continue;
    if (start >= from && start + length <= to) sliced.push(node);
    else if ("value" in node)
      sliced.push({
        ...node,
        value: node.value.slice(Math.max(0, from - start), to - start),
      });
    else if ("children" in node) {
      const children = slicePresentation(
        node.children,
        from - start,
        to - start,
        resumesAt - start,
      );
      sliced.push(
        node.type === "link" && start + length > resumesAt
          ? { type: "underline", children }
          : { ...node, children },
      );
    }
  }
  return sliced;
}

const CLIP_SLACK = 16;
const CLIPPED_URL = 40;

function hasLongUrl(nodes: readonly SuggestionPresentationNode[]): boolean {
  return nodes.some(
    (node) =>
      (node.type === "link" && node.url.length > CLIPPED_URL) ||
      ("children" in node && hasLongUrl(node.children)),
  );
}

export function clippedSuggestionUrl(url: string) {
  return url.length > CLIPPED_URL
    ? `${url.slice(0, graphemeBoundary(url, CLIPPED_URL))}…`
    : url;
}

function shortenUrls(
  nodes: readonly SuggestionPresentationNode[],
): SuggestionPresentationNode[] {
  return nodes.map((node) =>
    node.type === "link"
      ? {
          ...node,
          url: clippedSuggestionUrl(node.url),
          children: shortenUrls(node.children),
        }
      : "children" in node
        ? { ...node, children: shortenUrls(node.children) }
        : node,
  );
}

const graphemes = new (
  Intl as unknown as {
    Segmenter: new (
      locales: undefined,
      options: { granularity: "grapheme" },
    ) => {
      segment(text: string): {
        containing(
          index: number,
        ): { index: number; segment: string } | undefined;
      };
    };
  }
).Segmenter(undefined, { granularity: "grapheme" });

function graphemeBoundary(text: string, index: number, forward = false) {
  const grapheme = graphemes.segment(text).containing(index);
  if (!grapheme || grapheme.index === index) return index;
  return forward ? grapheme.index + grapheme.segment.length : grapheme.index;
}

export function clipSuggestionPresentation(
  nodes: SuggestionPresentationNode[],
  { head, tail }: { head: number; tail: number },
): SuggestionPresentationNode[] {
  const text = nodes.map(presentedText).join("");
  if (text.length <= head + tail + CLIP_SLACK)
    return hasLongUrl(nodes) ? shortenUrls(nodes) : nodes;
  const headSpace = text.slice(0, head + 1).search(/\s\S*$/);
  const headEnd = graphemeBoundary(
    text,
    headSpace > head / 2 ? headSpace : head,
  );
  const tailFrom = text.length - tail;
  const tailSpace = text.slice(tailFrom - 1).search(/\s/);
  const tailStart = graphemeBoundary(
    text,
    tailSpace >= 0 && tailSpace < tail / 2 ? tailFrom + tailSpace : tailFrom,
    true,
  );
  const ellipsis = `${headEnd === headSpace ? " " : ""}…${
    /\s/.test(text[tailStart - 1] ?? "") ? " " : ""
  }`;
  return shortenUrls([
    ...slicePresentation(nodes, 0, headEnd, tailStart),
    { type: "text", value: ellipsis },
    ...slicePresentation(nodes, tailStart, text.length),
  ]);
}
