/**
 * Handle the transient inline-AI artifacts an assistant leaves in a rich-text
 * fragment before it reaches a draft.
 *
 * When an assistant writes into an editor it marks the generated region with
 * completion attributes and wraps the previewed selection in throw-away spans.
 * None of that belongs in a saved draft body or a rendered suggestion. The
 * editor emits HTML, but this app's draft body is plain text, so the module
 * offers both layers:
 *
 * - `stripMailAiArtifacts` removes the artifacts from an HTML fragment and
 * keeps real markup (links, formatting, images) intact for an HTML consumer.
 * - `mailAiArtifactsToPlainText` flattens an artifact-bearing fragment into
 * the plain text the composer stores: entities such as `&amp;` are decoded,
 * formatting tags are dropped, line breaks and link destinations are kept,
 * non-content nodes (`script`, `style`, head metadata) and anything marked
 * `hidden` are skipped, and table cells are joined with a tab so distinct
 * fields never merge. Clean input (no artifact node) is returned
 * byte-for-byte unchanged, so ordinary text containing `<` or `&` is never
 * re-escaped or re-shaped.
 *
 * `hasMailAiArtifacts` is a markup-aware guard: it only counts an artifact
 * token when it sits inside a tag. It scans whole tags, including quoted
 * attribute values that legally contain `>`, so valid markup is never missed
 * and ordinary text that merely mentions the words does not trip it. Both
 * functions re-check the parsed DOM and return the input unchanged when no
 * artifact node exists, which makes a false-positive guard harmless. When no
 * DOM is present the input is returned unchanged, which keeps the module
 * import-safe on the server.
 */

const AI_MARKER_SELECTOR = "[data-ai-marker], [data-ai-marker-complete]";
const SELECTION_WRAPPER_SELECTOR =
  "span.fake-selection, span.fake-original-selection";

// Read whole tags at a time. A quoted attribute value may legally contain
// `>`, so a flat `[^>]*` scan stops early and misses the real tag; this
// pattern swallows quoted runs before looking for the closing `>`.
const TAG_PATTERN = /<[a-zA-Z](?:[^>"']|"[^"]*"|'[^']*')*>/g;
// The whitespace/quote class before a token accepts an attribute value as well
// as a class token; a value false-positive is harmless because the DOM pass
// below only removes actual artifact nodes.
const AI_MARKER_IN_TAG_PATTERN = /\sdata-ai-marker(?:-complete)?(?=[\s=>/])/i;
const SELECTION_CLASS_IN_TAG_PATTERN =
  /[\s"'=>]fake-(?:original-)?selection(?=[\s"'>])/i;

const TEXT_NODE = 3;
const ELEMENT_NODE = 1;

const BLOCK_TAGS = new Set([
  "ADDRESS",
  "ARTICLE",
  "ASIDE",
  "BLOCKQUOTE",
  "DD",
  "DIV",
  "DL",
  "DT",
  "FIELDSET",
  "FIGCAPTION",
  "FIGURE",
  "FOOTER",
  "FORM",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "HEADER",
  "HR",
  "LI",
  "MAIN",
  "NAV",
  "OL",
  "P",
  "PRE",
  "SECTION",
  "TABLE",
  "UL",
]);

// Subtree tags that never carry visible draft text. Nothing under them should
// become a suggestion body or an insertion payload, even when the fragment
// that carries the artifact also carries one of these nodes.
const NON_CONTENT_TAGS = new Set([
  "HEAD",
  "LINK",
  "META",
  "NOSCRIPT",
  "SCRIPT",
  "STYLE",
  "TEMPLATE",
  "TITLE",
]);

function tagHasArtifactToken(tag: string): boolean {
  return (
    AI_MARKER_IN_TAG_PATTERN.test(tag) ||
    SELECTION_CLASS_IN_TAG_PATTERN.test(tag)
  );
}

export function hasMailAiArtifacts(html: string): boolean {
  const tags = html.match(TAG_PATTERN);
  return tags !== null && tags.some(tagHasArtifactToken);
}

function isTextNode(node: Node): boolean {
  return node.nodeType === TEXT_NODE;
}

function isElementNode(node: Node): node is Element {
  return node.nodeType === ELEMENT_NODE;
}

function isSelectionWrapper(node: Node): boolean {
  return (
    isElementNode(node) &&
    (node.classList.contains("fake-selection") ||
      node.classList.contains("fake-original-selection"))
  );
}

// True when the subtree holds content that must survive (an element other than
// a selection wrapper or a line break). Recursing matters: a nested wrapper is
// not itself real content, but a link or formatting element inside it is.
function containsRealElement(node: Node): boolean {
  for (const child of Array.from(node.childNodes)) {
    if (!isElementNode(child)) continue;
    if (child.tagName === "BR") continue;
    if (isSelectionWrapper(child)) {
      if (containsRealElement(child)) return true;
      continue;
    }
    return true;
  }
  return false;
}

function containsLineBreak(node: Node): boolean {
  for (const child of Array.from(node.childNodes)) {
    if (!isElementNode(child)) continue;
    if (child.tagName === "BR") return true;
    if (isSelectionWrapper(child) && containsLineBreak(child)) return true;
  }
  return false;
}

function unwrapSelectionWrapper(wrapper: HTMLSpanElement): void {
  const parent = wrapper.parentNode;
  if (!parent) return;
  const children = Array.from(wrapper.childNodes);
  // Unwrap whenever there is content to keep; later passes clean any nested
  // wrapper left in the tree. Only a wrapper that is pure text collapses to a
  // text node, which keeps the existing "flatten text-only selection" output.
  if (containsRealElement(wrapper) || containsLineBreak(wrapper)) {
    wrapper.replaceWith(...children);
    return;
  }
  parent.replaceChild(
    document.createTextNode(wrapper.textContent ?? ""),
    wrapper,
  );
}

function unwrapMarker(marker: Element): void {
  marker.removeAttribute("data-ai-marker");
  marker.removeAttribute("data-ai-marker-complete");
  const parent = marker.parentNode;
  if (!parent) return;
  while (marker.firstChild) parent.insertBefore(marker.firstChild, marker);
  parent.removeChild(marker);
}

function hasArtifactNode(root: Element): boolean {
  return (
    root.querySelector(SELECTION_WRAPPER_SELECTOR) !== null ||
    root.querySelector(AI_MARKER_SELECTOR) !== null
  );
}

export function stripMailAiArtifacts(html: string): string {
  if (!html || !hasMailAiArtifacts(html)) return html;
  if (typeof document === "undefined") return html;
  const root = document.createElement("div");
  root.innerHTML = html;
  // The guard can only suggest markup; when the parsed fragment holds no real
  // re-serializing it (which would normalize escapes in clean text).
  if (!hasArtifactNode(root)) return html;
  root
    .querySelectorAll(SELECTION_WRAPPER_SELECTOR)
    .forEach((wrapper) => unwrapSelectionWrapper(wrapper as HTMLSpanElement));
  root
    .querySelectorAll(AI_MARKER_SELECTOR)
    .forEach((marker) => unwrapMarker(marker));
  return root.innerHTML;
}

function isMeaningfulLink(href: string): boolean {
  return /^(?:https?:|mailto:)/i.test(href.trim());
}

function collectPlainText(node: Node, out: string[]): void {
  if (isTextNode(node)) {
    out.push(node.textContent ?? "");
    return;
  }
  if (!isElementNode(node)) return;
  const tag = node.tagName;
  // Non-content nodes and hidden nodes never contribute visible draft text;
  // skipping the whole subtree keeps implementation text and concealed
  // content out of the suggestion and the insertion payload.
  if (NON_CONTENT_TAGS.has(tag) || node.hasAttribute("hidden")) return;
  if (tag === "BR") {
    out.push("\n");
    return;
  }
  if (tag === "IMG") {
    const alt = node.getAttribute("alt");
    if (alt) out.push(alt);
    return;
  }
  // Keep table fields distinct: a tab before every cell but the first in a
  // row, so "A" and "10" in adjacent cells never concatenate.
  if (tag === "TD" || tag === "TH") {
    const previous = node.previousElementSibling;
    if (previous && (previous.tagName === "TD" || previous.tagName === "TH")) {
      out.push("\t");
    }
  }
  const isBlock = BLOCK_TAGS.has(tag);
  if (isBlock && out.length > 0) out.push("\n");
  for (const child of Array.from(node.childNodes)) {
    collectPlainText(child, out);
  }
  if (tag === "A") {
    const href = node.getAttribute("href")?.trim() ?? "";
    const text = node.textContent?.trim() ?? "";
    if (href && href !== text && isMeaningfulLink(href)) {
      out.push(` (${href})`);
    }
  }
  if (isBlock) out.push("\n");
  // A row ends with a single newline; cells were separated with tabs above.
  if (tag === "TR") out.push("\n");
}

function normalizePlainText(text: string): string {
  return text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+/, "")
    .replace(/\n+$/, "");
}

/**
 * Flatten an artifact-bearing rich-text fragment to the plain text the app
 * stores in a draft body. Clean input (no artifact node) is returned
 * unchanged, so this is safe to call on any plain-text body.
 */
export function mailAiArtifactsToPlainText(html: string): string {
  if (!html || !hasMailAiArtifacts(html)) return html;
  if (typeof document === "undefined") return html;
  const root = document.createElement("div");
  root.innerHTML = html;
  if (!hasArtifactNode(root)) return html;
  const out: string[] = [];
  for (const child of Array.from(root.childNodes)) {
    collectPlainText(child, out);
  }
  return normalizePlainText(out.join(""));
}
