import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";

const blockedTags = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "template",
]);
const supportedTags = new Set([
  "p",
  "div",
  "strong",
  "em",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "h1",
  "h2",
  "h3",
  "blockquote",
]);
const tagAliases: Record<string, string> = {
  b: "strong",
  i: "em",
  strike: "s",
};
const blockTags = new Set([
  "blockquote",
  "div",
  "h1",
  "h2",
  "h3",
  "li",
  "ol",
  "p",
  "ul",
]);

const knownTagPattern = new RegExp(
  `</?(?:${[
    ...supportedTags,
    ...blockedTags,
    ...Object.keys(tagAliases),
    "a",
    "br",
  ].join("|")})(?:\\s[^>]*)?/?>`,
  "i",
);

function escapeText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttribute(text: string): string {
  return escapeText(text).replace(/"/g, "&quot;");
}

function safeLink(href: string | undefined): string | null {
  if (!href) return null;
  try {
    const url = new URL(href);
    return ["http:", "https:", "mailto:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function calendarDescriptionHtml(value: string): string {
  if (!value) return "";
  if (!knownTagPattern.test(value)) {
    return `<p>${escapeText(value).replace(/\r?\n/g, "<br>")}</p>`;
  }
  function render(node: DefaultTreeAdapterTypes.ChildNode): string {
    if (node.nodeName === "#text" && "value" in node)
      return escapeText(node.value);
    if (!("tagName" in node) || blockedTags.has(node.tagName)) return "";
    if (node.tagName === "br") return "<br>";
    const children = node.childNodes.map(render).join("");
    if (node.tagName === "a") {
      const href = safeLink(
        node.attrs.find((attr) => attr.name === "href")?.value,
      );
      return href
        ? `<a href="${escapeAttribute(href)}">${children}</a>`
        : children;
    }
    const tag = tagAliases[node.tagName] ?? node.tagName;
    if (!supportedTags.has(tag)) return children;
    const start = node.attrs.find((attr) => attr.name === "start")?.value;
    const attrs =
      tag === "ol" && start && /^-?\d{1,9}$/.test(start)
        ? ` start="${start}"`
        : "";
    return `<${tag}${attrs}>${children}</${tag}>`;
  }
  return parseFragment(value).childNodes.map(render).join("");
}

export function calendarDescriptionText(value: string): string {
  const html = calendarDescriptionHtml(value);
  if (!html) return "";
  function render(node: DefaultTreeAdapterTypes.ChildNode): string {
    if (node.nodeName === "#text" && "value" in node) return node.value;
    if (!("tagName" in node)) return "";
    if (node.tagName === "br") return "\n";
    const children = node.childNodes.map(render).join("");
    return blockTags.has(node.tagName) ? `${children}\n` : children;
  }
  return parseFragment(html).childNodes.map(render).join("").trim();
}
