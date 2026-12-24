import { parseBase64DataUrl } from "@agent-native/core/shared";
import {
  defaultTreeAdapter as tree,
  html as htmlSpec,
  parse,
  serialize,
  type DefaultTreeAdapterTypes as P5,
} from "parse5";

const SAFE_INLINE_IMAGE_DATA_URL_TYPES = new Set([
  "image/gif",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/avif",
]);

export const ALLOWED_TAGS: ReadonlySet<string> = new Set([
  "a",
  "article",
  "aside",
  "b",
  "blockquote",
  "br",
  "caption",
  "code",
  "col",
  "colgroup",
  "dd",
  "div",
  "dl",
  "dt",
  "em",
  "figcaption",
  "figure",
  "footer",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "i",
  "img",
  "li",
  "main",
  "ol",
  "p",
  "pre",
  "section",
  "small",
  "span",
  "source",
  "strong",
  "style",
  "sub",
  "sup",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "tr",
  "u",
  "ul",
  "video",
]);

export const DROP_WITH_CHILDREN: ReadonlySet<string> = new Set([
  "base",
  "button",
  "embed",
  "form",
  "iframe",
  "input",
  "link",
  "math",
  "meta",
  "object",
  "script",
  "select",
  "svg",
  "textarea",
]);

const ALLOWED_ATTRS = new Set([
  "align",
  "alt",
  "aria-label",
  "aria-hidden",
  "autoplay",
  "border",
  "cellpadding",
  "cellspacing",
  "class",
  "colspan",
  "controls",
  "height",
  "href",
  "id",
  "loop",
  "role",
  "rowspan",
  "src",
  "style",
  "target",
  "title",
  "muted",
  "playsinline",
  "preload",
  "poster",
  "type",
  "valign",
  "width",
]);

const TAG_ATTRS: Readonly<Record<string, ReadonlySet<string>>> = {
  ol: new Set(["reversed", "start", "type"]),
  li: new Set(["value"]),
};

const URL_ATTRS = new Set(["href", "src", "poster", "xlink:href"]);
const BOOLEAN_VIDEO_ATTRS = new Set([
  "autoplay",
  "controls",
  "loop",
  "muted",
  "playsinline",
]);

function decodeHtmlEntities(value: string): string {
  let decoded = value;
  for (let i = 0; i < 3; i++) {
    const next = decoded
      .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) =>
        String.fromCodePoint(Number.parseInt(hex, 16)),
      )
      .replace(/&#(\d+);?/g, (_, dec: string) =>
        String.fromCodePoint(Number.parseInt(dec, 10)),
      )
      .replace(/&colon;?/gi, ":")
      .replace(/&tab;?/gi, "\t")
      .replace(/&newline;?/gi, "\n")
      .replace(/&amp;?/gi, "&");
    if (next === decoded) break;
    decoded = next;
  }
  return decoded;
}

export function sanitizeSlideUrl(
  rawUrl: string | undefined,
  kind: "link" | "image" | "media" = "link",
  options?: { allowBlob?: boolean },
): string | null {
  const value = String(rawUrl ?? "").trim();
  if (!value) return null;

  const decoded = decodeHtmlEntities(value);
  const normalized = decoded.replace(/[\s\u0000-\u001f\u007f]+/g, "");
  const lower = normalized.toLowerCase();

  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("file:") ||
    lower.startsWith("//")
  ) {
    return null;
  }

  if (lower.startsWith("data:")) {
    if (kind !== "image") return null;
    const dataUrl = parseBase64DataUrl(decoded);
    return dataUrl && SAFE_INLINE_IMAGE_DATA_URL_TYPES.has(dataUrl.mediaType)
      ? value
      : null;
  }

  if (lower.startsWith("blob:")) {
    return (kind === "image" || kind === "media") && options?.allowBlob
      ? value
      : null;
  }

  if (value.startsWith("/") || value.startsWith("#")) return value;
  if (value.startsWith("./") || value.startsWith("../")) return value;

  try {
    const url = new URL(decoded);
    if (kind === "image" || kind === "media") {
      return url.protocol === "http:" || url.protocol === "https:"
        ? value
        : null;
    }
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol)
      ? value
      : null;
  } catch {
    return /^[a-z][a-z\d+.-]*:/i.test(lower) ? null : value;
  }
}

export function sanitizeCssValue(value: string): string | null {
  const decoded = decodeHtmlEntities(value);
  if (
    /(?:^|[^\w-])expression\s*\(/i.test(decoded) ||
    /(?:java|vb)script\s*:/i.test(decoded) ||
    /(?:^|[^\w-])url\s*\(/i.test(decoded) ||
    /@import/i.test(decoded) ||
    /-moz-binding/i.test(decoded) ||
    /behavior\s*:/i.test(decoded)
  ) {
    return null;
  }
  return value.trim();
}

/** Vendor-prefixed names (`-webkit-text-fill-color`) fail this and are dropped. */
export const isKeptCssProperty = (property: string) =>
  /^(?:--)?[a-zA-Z][\w-]*$/.test(property);

function sanitizeStyle(style: string): string {
  return style
    .split(";")
    .map((declaration) => {
      const idx = declaration.indexOf(":");
      if (idx <= 0) return null;
      const property = declaration.slice(0, idx).trim();
      const value = declaration.slice(idx + 1).trim();
      if (!isKeptCssProperty(property) || !value) return null;
      const safeValue = sanitizeCssValue(value);
      return safeValue ? `${property}: ${safeValue}` : null;
    })
    .filter(Boolean)
    .join("; ");
}

/**
 * A scope prefix left in stored CSS by an earlier save of the rendered DOM.
 * Re-prefixing it would chain two scopes that never match together, which
 * silently turned off every rule of a slide's stylesheet.
 */
const EXISTING_SCOPE_PREFIX =
  /^(?:\[data-slide-content-scope(?:=(?:"[^"]*"|'[^']*'|[^\]\s]*))?\](?:\s+|$))+/;

/** `from`, `to`, `50%`: the only selectors valid inside `@keyframes`, never scopable. */
const KEYFRAME_SELECTOR = /^(?:from|to|\d*\.?\d+%)$/i;

function scopeCssSelector(selector: string, scopeSelector?: string): string {
  const trimmed = selector.trim();
  if (!scopeSelector || !trimmed || trimmed.startsWith("@")) return trimmed;

  return trimmed
    .split(",")
    .map((part) => {
      const scoped = part.trim();
      const item = scoped.replace(EXISTING_SCOPE_PREFIX, "").trim();
      if (!scoped) return "";
      if (!item) return scopeSelector;
      if (KEYFRAME_SELECTOR.test(item)) return item;
      if (item === "*") return `${scopeSelector}, ${scopeSelector} *`;
      if (/^(?:html|body|:root)\b/i.test(item)) {
        return item.replace(/^(?:html|body|:root)\b/i, scopeSelector);
      }
      return `${scopeSelector} ${item}`;
    })
    .filter(Boolean)
    .join(", ");
}

function matchingCssBlockEnd(css: string, openingBrace: number): number {
  let depth = 0;
  let quote = "";
  for (let index = openingBrace; index < css.length; index += 1) {
    const character = css[index];
    if (quote) {
      if (character === "\\") index += 1;
      else if (character === quote) quote = "";
      continue;
    }
    if (character === "/" && css[index + 1] === "*") {
      const commentEnd = css.indexOf("*/", index + 2);
      if (commentEnd < 0) return -1;
      index = commentEnd + 1;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
    } else if (character === "{") {
      depth += 1;
    } else if (character === "}" && --depth === 0) {
      return index;
    }
  }
  return -1;
}

function sanitizeKeyframeRules(css: string): string {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(
    ([, selector, body]) => {
      const safeSelector = scopeCssSelector(String(selector).trim());
      const safeBody = sanitizeStyle(String(body));
      return safeSelector && safeBody
        ? [`${safeSelector} { ${safeBody}; }`]
        : [];
    },
  );
  return rules.join(" ");
}

function extractGeneratedCropKeyframes(css: string): {
  remaining: string;
  keyframes: string[];
} {
  const pattern = /@keyframes\s+(fmd_crop_[\w-]+)\s*\{/gi;
  const keyframes: string[] = [];
  let remaining = "";
  let copiedThrough = 0;
  for (let match = pattern.exec(css); match; match = pattern.exec(css)) {
    const openingBrace = pattern.lastIndex - 1;
    const closingBrace = matchingCssBlockEnd(css, openingBrace);
    if (closingBrace < 0) break;
    remaining += css.slice(copiedThrough, match.index);
    const body = sanitizeKeyframeRules(
      css.slice(openingBrace + 1, closingBrace),
    );
    if (body.trim()) keyframes.push(`@keyframes ${match[1]} { ${body} }`);
    copiedThrough = closingBrace + 1;
    pattern.lastIndex = copiedThrough;
  }
  remaining += css.slice(copiedThrough);
  return { remaining, keyframes };
}

function sanitizeStyleSheet(css: string, scopeSelector?: string): string {
  const withoutImports = css.replace(/@import[^;]+;?/gi, "");
  const { remaining, keyframes } =
    extractGeneratedCropKeyframes(withoutImports);
  const rules = remaining.replace(
    /([^{}]+)\{([^{}]*)\}/g,
    (_match, selector, body) => {
      const safeBody = sanitizeStyle(String(body));
      const safeSelector = scopeCssSelector(String(selector), scopeSelector);
      return safeBody && safeSelector ? `${safeSelector} { ${safeBody}; }` : "";
    },
  );
  return [...keyframes, rules]
    .filter(Boolean)
    .join(" ")
    .replace(/<\/style/gi, "<\\/style");
}

interface CleanOptions {
  scopeSelector: string | undefined;
  allowBlobImages: boolean;
  allowBlobVideos: boolean;
  disableVideoAutoplay: boolean;
}

function isAllowedAttribute(tag: string, name: string): boolean {
  return (
    ALLOWED_ATTRS.has(name) ||
    TAG_ATTRS[tag]?.has(name) === true ||
    /^(?:data|aria)-[\w:.-]+$/.test(name)
  );
}

/** The attributes an allowed element keeps, for the DOM and the parsed tree alike. */
function cleanAttributes(
  tag: string,
  attributes: Iterable<{ name: string; value: string }>,
  options: CleanOptions,
): Map<string, string> {
  const out = new Map<string, string>();
  for (const attr of attributes) {
    const name = attr.name.toLowerCase();
    const value = attr.value;
    if (!isAllowedAttribute(tag, name)) continue;
    if (URL_ATTRS.has(name)) {
      const kind =
        name === "poster" || tag === "img"
          ? "image"
          : tag === "video" || tag === "source"
            ? "media"
            : "link";
      const safeUrl = sanitizeSlideUrl(value, kind, {
        allowBlob:
          kind === "image" ? options.allowBlobImages : options.allowBlobVideos,
      });
      if (!safeUrl) continue;
      out.set(name, safeUrl);
      continue;
    }
    if (name === "style") {
      const safeStyle = sanitizeStyle(value);
      if (safeStyle) out.set("style", safeStyle);
      continue;
    }
    if (tag === "video" && BOOLEAN_VIDEO_ATTRS.has(name)) {
      if (value.toLowerCase() === "false") {
        continue;
      }
      if (name === "autoplay" && options.disableVideoAutoplay) {
        out.set("data-video-autoplay", "true");
        continue;
      }
      out.set(name, "");
      continue;
    }
    if (name === "preload" && !["none", "metadata", "auto"].includes(value)) {
      continue;
    }
    if (
      tag === "source" &&
      name === "type" &&
      !["video/mp4", "video/webm"].includes(
        value.toLowerCase().split(";")[0]?.trim() ?? "",
      )
    ) {
      continue;
    }
    if (name === "target" && value !== "_blank") continue;
    out.set(name, value);
  }

  if (tag === "video") {
    const autoplayConfigured =
      out.has("autoplay") || out.get("data-video-autoplay") === "true";
    if (
      autoplayConfigured &&
      !options.disableVideoAutoplay &&
      out.has("data-video-autoplay")
    ) {
      out.set("autoplay", "");
    }
    if (autoplayConfigured) {
      out.set("muted", "");
      out.set("playsinline", "");
    }
  }

  if (tag === "a") {
    out.set("target", "_blank");
    out.set("rel", "noopener noreferrer");
  }
  return out;
}

function cleanNode(
  node: Node,
  doc: Document,
  options: CleanOptions,
): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return doc.createTextNode(node.textContent ?? "");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null;

  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  if (DROP_WITH_CHILDREN.has(tag)) return null;

  if (tag === "style") {
    const safeCss = sanitizeStyleSheet(
      el.textContent ?? "",
      options.scopeSelector,
    );
    if (!safeCss.trim()) return null;
    const out = doc.createElement("style");
    out.textContent = safeCss;
    return out;
  }

  if (!ALLOWED_TAGS.has(tag)) {
    const fragment = doc.createDocumentFragment();
    for (const child of Array.from(el.childNodes)) {
      const cleaned = cleanNode(child, doc, {
        ...options,
        scopeSelector: undefined,
      });
      if (cleaned) fragment.appendChild(cleaned);
    }
    return fragment;
  }

  const out = doc.createElement(tag);
  for (const [name, value] of cleanAttributes(
    tag,
    Array.from(el.attributes),
    options,
  )) {
    out.setAttribute(name, value);
  }

  for (const child of Array.from(el.childNodes)) {
    const cleaned = cleanNode(child, doc, options);
    if (cleaned) out.appendChild(cleaned);
  }

  return out;
}

/** `cleanNode` for a parsed tree, where there is no DOM. */
function cleanParsedNode(
  node: P5.ChildNode,
  options: CleanOptions,
): P5.ChildNode[] {
  if (tree.isTextNode(node)) return [tree.createTextNode(node.value)];
  if (!tree.isElementNode(node)) return [];

  const tag = node.tagName;
  if (DROP_WITH_CHILDREN.has(tag)) return [];

  if (tag === "style") {
    // A stylesheet that never closes has swallowed the rest of the slide.
    if (!node.sourceCodeLocation?.endTag) return [];
    const css = node.childNodes
      .map((child) => (tree.isTextNode(child) ? child.value : ""))
      .join("");
    const safeCss = sanitizeStyleSheet(css, options.scopeSelector);
    if (!safeCss.trim()) return [];
    const out = tree.createElement("style", htmlSpec.NS.HTML, []);
    tree.appendChild(out, tree.createTextNode(safeCss));
    return [out];
  }

  if (!ALLOWED_TAGS.has(tag)) {
    return node.childNodes.flatMap((child) =>
      cleanParsedNode(child, { ...options, scopeSelector: undefined }),
    );
  }

  const out = tree.createElement(
    tag,
    htmlSpec.NS.HTML,
    Array.from(cleanAttributes(tag, node.attrs, options), ([name, value]) => ({
      name,
      value,
    })),
  );
  for (const child of node.childNodes) {
    for (const cleaned of cleanParsedNode(child, options)) {
      tree.appendChild(out, cleaned);
    }
  }
  return [out];
}

function sanitizeWithoutDom(source: string, options: CleanOptions): string {
  const root = parse(source, {
    scriptingEnabled: false,
    sourceCodeLocationInfo: true,
  }).childNodes.find((node) => tree.isElementNode(node));
  const section = (name: string) =>
    root?.childNodes
      .filter((node) => tree.isElementNode(node))
      .find((node) => node.tagName === name)?.childNodes ?? [];
  const out = tree.createDocumentFragment();
  for (const node of [
    ...section("head").filter((child) => child.nodeName === "style"),
    ...section("body"),
  ]) {
    for (const cleaned of cleanParsedNode(node, options)) {
      tree.appendChild(out, cleaned);
    }
  }
  return serialize(out);
}

interface MarkdownNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: MarkdownNode[];
}

/**
 * Holds the inline HTML of a Markdown slide to the elements and attributes an
 * HTML slide keeps. `ReactMarkdown` checks the URLs itself.
 */
export function cleanMarkdownTree(node: MarkdownNode): void {
  if (!node.children) return;
  node.children = node.children.flatMap((child) => {
    const tag = child.tagName;
    if (child.type !== "element" || !tag) return [child];
    if (DROP_WITH_CHILDREN.has(tag)) return [];
    cleanMarkdownTree(child);
    if (!ALLOWED_TAGS.has(tag)) return child.children ?? [];
    child.properties = Object.fromEntries(
      Object.entries(child.properties ?? {}).filter(([property]) =>
        isAllowedAttribute(
          tag,
          property === "className"
            ? "class"
            : property.replace(/^(data|aria)(?=[A-Z])/, "$1-").toLowerCase(),
        ),
      ),
    );
    return [child];
  });
}

export function sanitizeSlideHtml(
  html: string,
  options?: {
    scopeSelector?: string;
    allowBlobImages?: boolean;
    allowBlobVideos?: boolean;
    disableVideoAutoplay?: boolean;
  },
): string {
  const cleanOptions: CleanOptions = {
    scopeSelector: options?.scopeSelector,
    allowBlobImages: options?.allowBlobImages ?? false,
    allowBlobVideos: options?.allowBlobVideos ?? false,
    disableVideoAutoplay: options?.disableVideoAutoplay ?? false,
  };
  if (typeof DOMParser === "undefined") {
    return sanitizeWithoutDom(html, cleanOptions);
  }

  const doc = new DOMParser().parseFromString(html, "text/html");
  const fragment = doc.createDocumentFragment();
  for (const node of [
    ...Array.from(doc.head.querySelectorAll("style")),
    ...Array.from(doc.body.childNodes),
  ]) {
    const cleaned = cleanNode(node, doc, cleanOptions);
    if (cleaned) fragment.appendChild(cleaned);
  }

  const wrapper = doc.createElement("div");
  wrapper.appendChild(fragment);
  return wrapper.innerHTML;
}
