import type {
  BlockContent,
  DefinitionContent,
  ListItem,
  PhrasingContent,
  Root,
  RootContent,
  TableCell,
  TableRow,
} from "mdast";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkStringify from "remark-stringify";
import { unified } from "unified";

import type { PMMark, PMNode } from "../nfm";

/**
 * Writes page blocks as the Markdown the importer reads back into the same
 * blocks. It is the importer's inverse for what Markdown can hold; anything
 * else is named in `problems`, and the Markdown leaves it out.
 */
export interface PageMarkdownOptions {
  /** The link target to write for a link on the page. */
  href(href: string): string;
  /** The image source to write for an image on the page, or null when none. */
  src(src: string): string | null;
  /** Markers to match the file's own; the defaults are GitHub's. */
  style?: PageMarkdownStyle;
}

export interface PageMarkdownStyle {
  bullet?: "-" | "*" | "+";
  emphasis?: "*" | "_";
  strong?: "*" | "_";
}

export interface PageMarkdown {
  markdown: string;
  /** What the page holds that Markdown can't, in reading order. */
  problems: string[];
}

/** Content's GitHub alert callouts, by the icon and color each imports as. */
const GITHUB_ALERT_KINDS: ReadonlyArray<[string, string, string]> = [
  ["NOTE", "ℹ️", "blue_bg"],
  ["TIP", "💡", "green_bg"],
  ["IMPORTANT", "❗", "purple_bg"],
  ["WARNING", "⚠️", "yellow_bg"],
  ["CAUTION", "🛑", "red_bg"],
];

/** Outermost first, as the importer orders them; code is always innermost. */
const MARK_ORDER = ["link", "bold", "italic", "strike", "underline", "code"];

const HTML_TAGS: Record<string, string> = {
  bold: "b",
  italic: "i",
  strike: "s",
  underline: "u",
  code: "code",
};

export function pageBlocksToMarkdown(
  blocks: readonly PMNode[],
  options: PageMarkdownOptions,
): PageMarkdown {
  const writer = new BlockWriter(options);
  const root: Root = { type: "root", children: writer.blocks(blocks) };
  const style = options.style ?? {};
  const markdown = unified()
    .use(remarkStringify, {
      bullet: style.bullet ?? "-",
      emphasis: style.emphasis ?? "*",
      strong: style.strong ?? "*",
      fence: "`",
      fences: true,
      listItemIndent: "one",
      rule: "-",
      setext: false,
      resourceLink: true,
    })
    .use(remarkGfm, { tablePipeAlign: false })
    .use(remarkMath)
    .stringify(root);
  return { markdown: String(markdown), problems: writer.problems };
}

class BlockWriter {
  readonly problems: string[] = [];

  constructor(private readonly options: PageMarkdownOptions) {}

  blocks(nodes: readonly PMNode[]): RootContent[] {
    const out: RootContent[] = [];
    for (let index = 0; index < nodes.length; index++) {
      const node = itemAt(nodes, index);
      if (!node) continue;
      // The importer splits one list into a list per run of task and plain
      // items, so those runs are written back as the one list they were.
      if (isUnorderedList(node)) {
        const run = [node];
        for (
          let next = itemAt(nodes, index + 1);
          isUnorderedList(next);
          next = itemAt(nodes, index + 1)
        ) {
          run.push(next);
          index++;
        }
        out.push(this.list(run, false, 1));
        continue;
      }
      out.push(...this.block(node));
    }
    return out;
  }

  private problem(text: string) {
    this.problems.push(text);
  }

  /** A color or indent set on a block in Content, which Markdown can't write. */
  private layout(node: PMNode, what = "a block color") {
    const color = node.attrs?.color;
    // A callout's color says which GitHub alert it is.
    if (node.type !== "notionCallout" && color && color !== "default") {
      this.problem(what);
    }
    if ((Number(node.attrs?.indent) || 0) > 0)
      this.problem("an indented block");
  }

  private block(node: PMNode): RootContent[] {
    this.layout(node);
    switch (node.type) {
      case "paragraph": {
        const children = this.inline(node.content ?? [], false);
        return children.length ? [{ type: "paragraph", children }] : [];
      }
      case "heading":
        return [
          {
            type: "heading",
            depth: headingDepth(node.attrs?.level),
            children: this.inline(node.content ?? [], false),
          },
        ];
      case "blockquote":
        return [
          {
            type: "blockquote",
            children: this.blocks(node.content ?? []) as Array<
              BlockContent | DefinitionContent
            >,
          },
        ];
      case "orderedList": {
        const start = Number(node.attrs?.start ?? 1);
        return [this.list([node], true, Number.isFinite(start) ? start : 1)];
      }
      case "codeBlock":
        return [
          {
            type: "code",
            lang: stringAttr(node.attrs?.language),
            meta: null,
            value: plainText(node.content ?? []),
          },
        ];
      case "horizontalRule":
        return [{ type: "thematicBreak" }];
      case "image": {
        const image = this.image(node);
        return image ? [{ type: "paragraph", children: [image] }] : [];
      }
      case "table":
        return this.table(node);
      case "notionBlockAtom":
        if (node.attrs?.tagName === "equation") {
          return [{ type: "math", value: String(node.attrs.label ?? "") }];
        }
        this.problem(`a ${String(node.attrs?.tagName ?? "embedded")} block`);
        return [];
      case "notionCallout":
        return this.callout(node);
      case "notionToggle":
        return this.toggle(node);
      default:
        this.problem(`a ${node.type} block`);
        return [];
    }
  }

  private list(lists: PMNode[], ordered: boolean, start: number) {
    const children: ListItem[] = [];
    for (const list of lists) {
      for (const item of list.content ?? []) {
        this.layout(item);
        const checked =
          item.type === "taskItem" ? item.attrs?.checked === true : null;
        children.push({
          type: "listItem",
          spread: false,
          checked,
          children: this.blocks(item.content ?? []) as Array<
            BlockContent | DefinitionContent
          >,
        });
      }
    }
    return {
      type: "list" as const,
      ordered,
      start: ordered ? start : null,
      spread: false,
      children,
    };
  }

  private image(node: PMNode): PhrasingContent | null {
    const written = this.options.src(String(node.attrs?.src ?? ""));
    if (written === null) {
      this.problem("an image added in Content");
      return null;
    }
    return {
      type: "image",
      url: written,
      alt: String(node.attrs?.alt ?? ""),
      title: null,
    };
  }

  private table(node: PMNode): RootContent[] {
    if (node.attrs?.headerRow === false || node.attrs?.headerColumn === true) {
      this.problem("a table without a header row");
    }
    const colMeta: unknown = node.attrs?.colMeta;
    const columns: unknown[] = Array.isArray(colMeta) ? colMeta : [];
    if (
      columns.some(
        (column) =>
          typeof column === "object" &&
          column !== null &&
          "color" in column &&
          column.color &&
          column.color !== "default",
      )
    ) {
      this.problem("a table column color");
    }
    const rows = node.content ?? [];
    const align = (itemAt(rows, 0)?.content ?? []).map((cell) => {
      const value = cell.attrs?.textAlign;
      return value === "left" || value === "right" || value === "center"
        ? value
        : null;
    });
    const children: TableRow[] = rows.map((row) => {
      this.layout(row, "a table row color");
      return {
        type: "tableRow",
        children: (row.content ?? []).map((cell): TableCell => {
          this.layout(cell, "a table cell color");
          return { type: "tableCell", children: this.cell(cell) };
        }),
      };
    });
    return [{ type: "table", align, children }];
  }

  private cell(cell: PMNode): PhrasingContent[] {
    const blocks = (cell.content ?? []).filter(
      (block) => !(block.type === "paragraph" && !block.content?.length),
    );
    if (blocks.length > 1 || blocks.some((b) => b.type !== "paragraph")) {
      this.problem("a table cell with more than one line of text");
    }
    const first = itemAt(blocks, 0);
    if (first?.type !== "paragraph") return [];
    this.layout(first);
    return this.inline(first.content ?? [], true);
  }

  private callout(node: PMNode): RootContent[] {
    const kind = GITHUB_ALERT_KINDS.find(
      ([, icon, color]) =>
        node.attrs?.icon === icon && node.attrs.color === color,
    )?.[0];
    if (!kind) {
      this.problem("a callout");
      return [];
    }
    const content = this.blocks(node.content ?? []);
    const marker: PhrasingContent = { type: "html", value: `[!${kind}]` };
    const first = itemAt(content, 0);
    const rest = content.slice(1);
    const lead =
      first?.type === "paragraph"
        ? {
            ...first,
            children: [
              { ...marker, value: `${marker.value}\n` },
              ...first.children,
            ],
          }
        : null;
    return [
      {
        type: "blockquote",
        children: (lead
          ? [lead, ...rest]
          : [{ type: "paragraph", children: [marker] }, ...content]) as Array<
          BlockContent | DefinitionContent
        >,
      },
    ];
  }

  private toggle(node: PMNode): RootContent[] {
    const children = node.content ?? [];
    const summary = itemAt(children, 0);
    const body = children.slice(1);
    const title =
      summary?.type === "notionToggleSummary"
        ? this.inlineHtml(summary.content ?? [])
        : "";
    const open = node.attrs?.open === true ? " open" : "";
    return [
      {
        type: "html",
        value: `<details${open}>\n<summary>${title}</summary>`,
      },
      ...this.blocks(summary?.type === "notionToggleSummary" ? body : children),
      { type: "html", value: "</details>" },
    ];
  }

  /** Inline content as Markdown, nesting marks so runs that share one share its node. */
  private inline(
    inlineNodes: readonly PMNode[],
    inCell: boolean,
  ): PhrasingContent[] {
    const nodes = inlineNodes.map(withUnderline);
    const root: PhrasingContent[] = [];
    const open: Array<{
      mark: PMMark;
      children: PhrasingContent[];
      close?: () => void;
    }> = [];
    const target = () => itemAt(open, open.length - 1)?.children ?? root;

    for (let index = 0; index < nodes.length; index++) {
      const node = itemAt(nodes, index);
      if (!node) continue;
      const before = itemAt(nodes, index - 1);
      const after = itemAt(nodes, index + 1);
      // A line break inside formatting stays inside it.
      const marks = (
        node.type === "hardBreak"
          ? sharedMarks(before, after)
          : (node.marks ?? [])
      ).filter((mark) => mark.type !== "code");
      const code = node.marks?.some((mark) => mark.type === "code") ?? false;
      let keep = 0;
      while (keep < open.length) {
        const entry = itemAt(open, keep);
        if (!entry || !marks.some((mark) => sameMark(mark, entry.mark))) break;
        keep++;
      }
      while (open.length > keep) open.pop()?.close?.();
      // A mark that runs further opens first, so it wraps the shorter ones
      // and stays one node: `**[a](u) b**`, not `[**a**](u)** b**`.
      const fresh = marks
        .filter((mark) => !open.some((entry) => sameMark(entry.mark, mark)))
        .map((mark) => ({ mark, run: markRun(nodes, index, mark) }))
        .sort((a, b) => b.run - a.run || markRank(a.mark) - markRank(b.mark))
        .map(({ mark }) => mark);
      for (const mark of fresh) {
        const parent = target();
        switch (mark.type) {
          case "link": {
            const link = {
              type: "link" as const,
              url: this.options.href(String(mark.attrs?.href ?? "")),
              title: null,
              children: [] as PhrasingContent[],
            };
            parent.push(link);
            open.push({ mark, children: link.children });
            break;
          }
          case "bold":
          case "italic":
          case "strike": {
            const wrapper = {
              type:
                mark.type === "bold"
                  ? ("strong" as const)
                  : mark.type === "italic"
                    ? ("emphasis" as const)
                    : ("delete" as const),
              children: [] as PhrasingContent[],
            };
            parent.push(wrapper);
            open.push({ mark, children: wrapper.children });
            break;
          }
          case "underline":
            // The importer reads `<u>` as underline; Markdown has none.
            parent.push({ type: "html", value: "<u>" });
            open.push({
              mark,
              children: parent,
              close: () => parent.push({ type: "html", value: "</u>" }),
            });
            break;
          default:
            this.problem(`${markLabel(mark)} formatting`);
            open.push({ mark, children: parent });
        }
      }

      const parent = target();
      if (node.type === "text") {
        const text = node.text ?? "";
        const last = itemAt(parent, parent.length - 1);
        if (code && last?.type === "inlineCode") last.value += text;
        else if (code) parent.push({ type: "inlineCode", value: text });
        else if (last?.type === "text") last.value += text;
        else parent.push({ type: "text", value: text });
      } else if (node.type === "hardBreak") {
        // A code span written across two lines keeps its line break.
        const last = itemAt(parent, parent.length - 1);
        if (
          !inCell &&
          last?.type === "inlineCode" &&
          after?.type === "text" &&
          after.marks?.some((mark) => mark.type === "code") &&
          sameMarks(after.marks, before?.marks)
        ) {
          last.value += "\n";
          continue;
        }
        parent.push(
          inCell ? { type: "html", value: "<br>" } : { type: "break" },
        );
      } else if (
        node.type === "notionInlineAtom" &&
        node.attrs?.tagName === "math"
      ) {
        parent.push({
          type: "inlineMath",
          value: String(node.attrs.label ?? ""),
        });
      } else {
        this.problem(inlineLabel(node));
      }
    }
    while (open.length) open.pop()?.close?.();
    return root;
  }

  /** A toggle's title, which the importer reads as HTML. */
  private inlineHtml(nodes: readonly PMNode[]): string {
    let out = "";
    let link: { mark: PMMark; href: string } | undefined;
    for (const node of nodes.map(withUnderline)) {
      let text: string;
      let linked: typeof link;
      if (node.type === "text") text = escapeHtml(node.text ?? "");
      else if (node.type === "hardBreak") text = " ";
      else {
        this.problem(inlineLabel(node));
        link = undefined;
        continue;
      }
      const marks = [...(node.marks ?? [])].sort(
        (a, b) => markRank(b) - markRank(a),
      );
      for (const mark of marks) {
        if (mark.type === "link") {
          // A link whose text changes formatting spans several text nodes;
          // it is one reference in the file, so it is spelled once.
          const href =
            link && sameMark(link.mark, mark)
              ? link.href
              : this.options.href(String(mark.attrs?.href ?? ""));
          linked = { mark, href };
          text = `<a href="${escapeHtml(href)}">${text}</a>`;
        } else {
          const tag = HTML_TAGS[mark.type];
          if (tag) text = `<${tag}>${text}</${tag}>`;
          else this.problem(`${markLabel(mark)} formatting`);
        }
      }
      link = linked;
      out += text;
    }
    return out;
  }
}

function isUnorderedList(node: PMNode | undefined): node is PMNode {
  return node?.type === "bulletList" || node?.type === "taskList";
}

function headingDepth(level: unknown): 1 | 2 | 3 | 4 | 5 | 6 {
  const depth = Math.min(6, Math.max(1, Math.trunc(Number(level) || 1)));
  return depth as 1 | 2 | 3 | 4 | 5 | 6;
}

function stringAttr(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function plainText(nodes: readonly PMNode[]): string {
  return nodes
    .map((node) =>
      node.type === "text"
        ? (node.text ?? "")
        : node.type === "hardBreak"
          ? "\n"
          : "",
    )
    .join("");
}

/** How many inline nodes from `index` on carry `mark`. */
function markRun(nodes: readonly PMNode[], index: number, mark: PMMark) {
  const has = (node: PMNode | undefined) =>
    node?.marks?.some((other) => sameMark(other, mark)) ?? false;
  let end = index;
  for (let node = itemAt(nodes, end); node; node = itemAt(nodes, end)) {
    if (
      !has(node) &&
      !(node.type === "hardBreak" && has(itemAt(nodes, end + 1)))
    ) {
      break;
    }
    end++;
  }
  return end - index;
}

function itemAt<T>(items: readonly T[], index: number): T | undefined {
  return items[index];
}

function sharedMarks(
  before: PMNode | undefined,
  after: PMNode | undefined,
): PMMark[] {
  return (before?.marks ?? []).filter((mark) =>
    (after?.marks ?? []).some((other) => sameMark(mark, other)),
  );
}

function sameMarks(
  a: readonly PMMark[] | undefined,
  b: readonly PMMark[] | undefined,
): boolean {
  const left = a ?? [];
  const right = b ?? [];
  return (
    left.length === right.length &&
    left.every((mark) => right.some((other) => sameMark(mark, other)))
  );
}

function markRank(mark: PMMark): number {
  const rank = MARK_ORDER.indexOf(mark.type);
  return rank === -1 ? MARK_ORDER.length : rank;
}

function sameMark(a: PMMark, b: PMMark): boolean {
  if (a.type !== b.type) return false;
  if (a.type === "link") return a.attrs?.href === b.attrs?.href;
  return JSON.stringify(a.attrs ?? null) === JSON.stringify(b.attrs ?? null);
}

/** Content stores underline as a span with no color; Markdown writes `<u>`. */
function withUnderline(node: PMNode): PMNode {
  if (!node.marks) return node;
  return {
    ...node,
    marks: node.marks.map((mark) => {
      const attrs = mark.attrs ?? {};
      const underline = attrs.underline === "true" || attrs.underline === true;
      return mark.type === "notionSpan" &&
        underline &&
        !attrs.color &&
        !attrs.bgColor &&
        !attrs.href
        ? { type: "underline" }
        : mark;
    }),
  };
}

function markLabel(mark: PMMark): string {
  if (mark.type === "notionSpan") {
    if (mark.attrs?.bgColor) return "highlight";
    if (mark.attrs?.color) return "color";
  }
  return mark.type;
}

function inlineLabel(node: PMNode): string {
  if (node.type === "notionInlineAtom") {
    return `an inline ${String(node.attrs?.tagName ?? "embed")}`;
  }
  return `an inline ${node.type}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
