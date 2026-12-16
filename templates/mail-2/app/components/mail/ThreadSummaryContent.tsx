import {
  Children,
  isValidElement,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import ReactMarkdown, { type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";

function filterSummaryLines(summary: string): string {
  return summary
    .split("\n")
    .filter((line) => !/^\s*(?:[-*+]|\d+[.)])\s*$/.test(line))
    .join("\n");
}

function escapeSummaryText(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return value.replace(
    /[&<>"']/g,
    (character) => entities[character] ?? character,
  );
}

/** Restore literal tags only after Markdown parsing, so attribute URLs stay inert. */
function summaryMarkdown(value: string) {
  const literals: string[] = [];
  const tokenized = value.replace(
    /<\/?[a-z][a-z0-9:-]*(?:\s[^<>]*?)?\/?>|\uE000/gi,
    (literal) => {
      const index = literals.push(literal) - 1;
      return `\uE000SUMMARY${index}\uE001`;
    },
  );
  const restore = (text: string) =>
    text.replace(
      /\uE000SUMMARY(\d+)\uE001/g,
      (token, index: string) => literals[Number(index)] ?? token,
    );
  const transform = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    const record = node as Record<string, unknown>;
    if (
      (record.type === "inlineCode" || record.type === "code") &&
      typeof record.value === "string"
    )
      record.value = record.value
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&");
    for (const property of ["value", "url", "title", "alt"]) {
      if (typeof record[property] === "string")
        record[property] = restore(record[property]);
    }
    if (Array.isArray(record.children)) record.children.forEach(transform);
  };
  return {
    markdown: escapeSummaryText(tokenized),
    restoreLiterals: () => transform,
  };
}

function linkText(children: ReactNode): string {
  return Children.toArray(children)
    .map((child): string => {
      if (typeof child === "string" || typeof child === "number")
        return String(child);
      if (!isValidElement<{ children?: ReactNode; alt?: unknown }>(child))
        return "";
      return typeof child.props.alt === "string"
        ? child.props.alt
        : linkText(child.props.children);
    })
    .join("");
}

function urlShape(value: string): string {
  return value.replace(/^(?:ftp|https?):\/\//i, "").replace(/^www\./i, "");
}

function displayedLink(children: ReactNode, destination: string): ReactNode {
  const text = linkText(children);
  if (urlShape(text) !== urlShape(destination)) return children;
  const label = text.replace(/^(?:ftp|https?):\/\/(?:www\.)?/i, "");
  if (label.length <= 22) return label;
  let prefix = label.slice(0, 20);
  const last = prefix.charCodeAt(prefix.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) prefix = prefix.slice(0, -1);
  return `${prefix}…`;
}

/**
 * Only the absolute protocols that summary links use are made navigable. Everything else, including
 * any value the markdown URL transform already neutralised, is rendered as plain text so it cannot
 * be activated.
 */
function safeSummaryHref(href: string | undefined): string | undefined {
  if (!href) return undefined;
  try {
    const protocol = new URL(href).protocol;
    if (protocol === "http:" || protocol === "https:" || protocol === "mailto:")
      return href;
  } catch {
    // Not an absolute URL: not a navigable summary link.
  }
  return undefined;
}

interface ThreadSummaryContentProps {
  /** Raw multi-line summary text from the headless controller. */
  summary: string;
}

/**
 * Renders the expanded conversation summary.
 *
 * The markdown is parsed with GFM only. There is no raw-HTML plugin and no
 * `dangerouslySetInnerHTML`, so author-supplied HTML stays literal text.
 * Images are replaced by their alt text so nothing can request the network,
 * dangerous URL protocols stay inert through `react-markdown`'s default URL
 * transform, and external links use the app's existing new-window attributes.
 */
export function ThreadSummaryContent({ summary }: ThreadSummaryContentProps) {
  const prepared = summaryMarkdown(filterSummaryLines(summary));
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, prepared.restoreLiterals]}
      components={{
        p: ({ children }) => (
          <div className="mail-thread-summary-paragraph">{children}</div>
        ),
        ul: ({
          node: _node,
          ...props
        }: ComponentPropsWithoutRef<"ul"> & { node?: unknown }) => (
          <ul {...props} className="mail-thread-summary-list" />
        ),
        ol: ({
          node: _node,
          ...props
        }: ComponentPropsWithoutRef<"ol"> & { node?: unknown }) => (
          <ol {...props} className="mail-thread-summary-list" />
        ),
        a: ({
          node: _node,
          href,
          children,
          ...props
        }: ComponentPropsWithoutRef<"a"> & ExtraProps) => {
          const destination = safeSummaryHref(href);
          if (!destination) {
            return (
              <span className="mail-thread-summary-link-text">{children}</span>
            );
          }
          return (
            <a
              {...props}
              className="mail-thread-summary-link"
              href={destination}
              rel="noopener noreferrer"
              target="_blank"
            >
              {displayedLink(children, destination)}
            </a>
          );
        },
        img: ({
          node: _node,
          alt,
        }: ComponentPropsWithoutRef<"img"> & {
          node?: unknown;
        }) =>
          alt ? (
            <span className="mail-thread-summary-image-alt">{alt}</span>
          ) : null,
      }}
    >
      {prepared.markdown}
    </ReactMarkdown>
  );
}
