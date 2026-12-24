const BLOCKED_TAGS =
  "script,style,iframe,object,embed,link,meta,base,form,noscript,frame,frameset,applet,marquee,portal";
const DIAGRAM_BLOCKED_TAGS = `${BLOCKED_TAGS},math,foreignObject,foreignobject`;

const URL_ATTRS = new Set([
  "href",
  "src",
  "xlink:href",
  "srcdoc",
  "action",
  "formaction",
  "background",
  "poster",
  "data",
  "ping",
]);

const SAFE_SCHEMES = new Set(["http:", "https:", "mailto:", "tel:", "ftp:"]);

const DIAGRAM_ARROW_DIRECTIONS = new Set([
  "right",
  "left",
  "up",
  "down",
  "both",
  "refresh",
]);

const DIAGRAM_ARROW_ENTITY_TEXT: Record<string, string> = {
  "&rarr;": "→",
  "&larr;": "←",
  "&uarr;": "↑",
  "&darr;": "↓",
  "&harr;": "↔",
  "&#8592;": "←",
  "&#8593;": "↑",
  "&#8594;": "→",
  "&#8595;": "↓",
  "&#8596;": "↔",
  "&#10145;": "➡",
  "&#8635;": "↻",
};

const URL_IGNORED_CHARACTERS = /[\s\u0000-\u0020\u007f-\u009f]+/g;
const RELATIVE_URL_BASE = "https://relative.invalid/";
const SAFE_DATA_IMAGE = /^data:image\/(png|jpe?g|gif|webp);/i;

function isSafeUrl(value: string): boolean {
  const compact = (value || "").replace(URL_IGNORED_CHARACTERS, "");
  if (!URL.canParse(compact, RELATIVE_URL_BASE)) return false;
  const url = new URL(compact, RELATIVE_URL_BASE);
  if (url.protocol === "data:") return SAFE_DATA_IMAGE.test(url.href);
  return SAFE_SCHEMES.has(url.protocol);
}

function animatesLinkTarget(el: Element): boolean {
  return Array.from(el.attributes).some(
    (attr) =>
      attr.name.toLowerCase() === "attributename" && /href/i.test(attr.value),
  );
}

const DANGEROUS_STYLE =
  /(expression\s*\(|javascript:|vbscript:|url\s*\(\s*['"]?\s*(?:javascript|vbscript|data:text\/html))/i;
const DANGEROUS_CSS =
  /(@(?:import|font-face|keyframes|page|namespace|charset)\b|expression\s*\(|javascript:|vbscript:|data:text\/html|data:image\/svg\+xml|<\/?\s*(?:script|style)\b)/i;
const DANGEROUS_VIEWPORT_CSS =
  /(?:^|[;{\s])position\s*:\s*(?:fixed|sticky)\b|(?:^|[;{\s])z-index\s*:\s*[1-9]\d{4,}\b/i;

function decodeCssSafetyEscapes(value: string): string {
  return value.replace(/\\([0-9a-fA-F]{1,6}\s?|.)/g, (_match, escaped) => {
    const hex = String(escaped).match(/^[0-9a-fA-F]{1,6}/)?.[0];
    if (hex) {
      const point = Number.parseInt(hex, 16);
      return Number.isFinite(point) ? String.fromCodePoint(point) : "";
    }
    return String(escaped)[0] ?? "";
  });
}

function cssSafetyText(value: string): string {
  return decodeCssSafetyEscapes(value)
    .toLowerCase()
    .replace(/[\u0000-\u0020]+/g, "");
}

type SanitizeElementOptions = {
  stripRuntimeDirectives?: boolean;
  stripWireframeThemeClasses?: boolean;
};

const TAILWIND_THEME_COLORS =
  /^(?:bg|text|border|ring|outline|divide|placeholder|from|via|to|accent|caret|decoration|fill|stroke)-(?:inherit|current|transparent|black|white|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{2,3})?(?:\/[\d.]+)?$/;
const TAILWIND_ARBITRARY_THEME_COLOR =
  /^(?:bg|text|border|ring|outline|divide|placeholder|from|via|to|accent|caret|decoration|fill|stroke)-\[/;
const TAILWIND_SHADOW = /^shadow(?:$|-)/;

function baseClassName(className: string): string {
  let bracketDepth = 0;
  let lastVariantSeparator = -1;
  for (let index = 0; index < className.length; index += 1) {
    const char = className[index];
    if (char === "[") bracketDepth += 1;
    if (char === "]") bracketDepth = Math.max(0, bracketDepth - 1);
    if (char === ":" && bracketDepth === 0) lastVariantSeparator = index;
  }
  return className.slice(lastVariantSeparator + 1);
}

function isWireframeThemeClass(className: string): boolean {
  const base = baseClassName(className);
  return (
    TAILWIND_THEME_COLORS.test(base) ||
    TAILWIND_ARBITRARY_THEME_COLOR.test(base) ||
    TAILWIND_SHADOW.test(base)
  );
}

function stripWireframeThemeClasses(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .filter((className) => !isWireframeThemeClass(className))
    .join(" ");
}

function diagramArrowDirection(value: string): string | undefined {
  const normalized = value
    .replace(
      /&(?:r|l|u|d|h)arr;|&#(?:8592|8593|8594|8595|8596|8635|10145);/gi,
      (entity) => DIAGRAM_ARROW_ENTITY_TEXT[entity.toLowerCase()] ?? entity,
    )
    .replace(/\uFE0F/g, "")
    .trim();

  if (DIAGRAM_ARROW_DIRECTIONS.has(normalized)) return normalized;
  if (/[↔⇄⇆⇔]/u.test(normalized)) return "both";
  if (/[←⬅⇐]/u.test(normalized)) return "left";
  if (/[↑⬆⇑]/u.test(normalized)) return "up";
  if (/[↓⬇⇓]/u.test(normalized)) return "down";
  if (/[↻↺⟳⟲]/u.test(normalized)) return "refresh";
  if (/[→➡➜➔➝➞➟➠⇢⇒]/u.test(normalized)) return "right";
  return undefined;
}

function normalizeDiagramArrows(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>(".diagram-arrow").forEach((node) => {
    const explicit = node.getAttribute("data-arrow");
    const direction = DIAGRAM_ARROW_DIRECTIONS.has(explicit ?? "")
      ? explicit
      : diagramArrowDirection(node.textContent ?? "");
    if (!direction) return;
    node.setAttribute("data-arrow", direction);
    node.replaceChildren();
  });
}

function normalizeFallbackDiagramArrows(html: string): string {
  return html.replace(
    /(<(?:div|span)\b[^>]*\bclass\s*=\s*(?:"[^"]*\bdiagram-arrow\b[^"]*"|'[^']*\bdiagram-arrow\b[^']*')[^>]*>)([\s\S]*?)(<\/(?:div|span)>)/gi,
    (_match, open: string, body: string, close: string) => {
      const direction = diagramArrowDirection(body);
      if (!direction) return `${open}${body}${close}`;
      return `${open.replace(/>$/, ` data-arrow="${direction}">`)}${close}`;
    },
  );
}

function fallbackStrip(html: string, options?: SanitizeElementOptions): string {
  const stripScheme = (m: string, dq?: string, sq?: string, uq?: string) => {
    const v = (dq ?? sq ?? uq ?? "").replace(/[\s\u0000-\u001f]+/g, "");
    return /^(?:javascript|vbscript):|^data:text\/html/i.test(v) ? "" : m;
  };
  let out = html
    .replace(
      /<\/?(?:script|style|iframe|object|embed|link|meta|base|form|noscript|frame|frameset|applet|marquee|portal)\b[^>]*>/gi,
      "",
    )
    .replace(/\son[a-z][\w:-]*\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(
      /\s(?:href|src|xlink:href|action|formaction|poster|background|data|ping)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
      stripScheme,
    )
    .replace(/\sstyle\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, (m) =>
      DANGEROUS_STYLE.test(m) ? "" : m,
    );
  if (options?.stripWireframeThemeClasses) {
    out = out.replace(
      /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
      (_match, doubleQuoted, singleQuoted, bare) => {
        const next = stripWireframeThemeClasses(
          doubleQuoted ?? singleQuoted ?? bare ?? "",
        );
        return next ? ` class="${next}"` : "";
      },
    );
  }
  return out;
}

export function sanitizeWireframeHtml(
  html: string | undefined,
  options?: { preserveThemeClasses?: boolean },
): string {
  if (!html) return "";
  const stripWireframeThemeClasses = !options?.preserveThemeClasses;
  if (typeof DOMParser === "undefined" || typeof document === "undefined") {
    return fallbackStrip(html, { stripWireframeThemeClasses });
  }
  return sanitizeFragment(html, (root) =>
    sanitizeTree(root, BLOCKED_TAGS, { stripWireframeThemeClasses }),
  );
}

export function sanitizeDiagramHtml(html: string | undefined): string {
  if (!html) return "";
  if (typeof DOMParser === "undefined" || typeof document === "undefined") {
    return normalizeFallbackDiagramArrows(
      fallbackStrip(html)
        .replace(/<\/?\s*(?:math|foreignObject|foreignobject)\b[^>]*>/gi, "")
        .replace(
          /\s(?:@[\w:.-]+|x-on:[\w:.-]+|:on[\w:.-]+|x-bind:on[\w:.-]+|:style|x-bind:style)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,
          "",
        ),
    );
  }
  return sanitizeFragment(html, (root) => {
    const changed = sanitizeTree(root, DIAGRAM_BLOCKED_TAGS, {
      stripRuntimeDirectives: true,
    });
    normalizeDiagramArrows(root);
    return changed;
  });
}

export function sanitizeWireframeCss(css: string | undefined): string {
  if (!css) return "";
  return css
    .split("\n")
    .filter((line) => {
      const decoded = decodeCssSafetyEscapes(line);
      const compact = cssSafetyText(line);
      return !(
        DANGEROUS_CSS.test(line) ||
        DANGEROUS_CSS.test(decoded) ||
        DANGEROUS_VIEWPORT_CSS.test(decoded) ||
        /(?:javascript|vbscript):|data:(?:text\/html|image\/svg\+xml)|expression\(|url\(['"]?(?:javascript|vbscript|data:(?:text\/html|image\/svg\+xml))/.test(
          compact,
        )
      );
    })
    .join("\n")
    .replace(/\bjava\s*script\s*:/gi, "")
    .replace(/\bvb\s*script\s*:/gi, "")
    .replace(/\bdata\s*:\s*(?:text\/html|image\/svg\+xml)/gi, "");
}

export function scopeDesignCss(css: string, scopeSelector: string): string {
  if (!css.trim()) return "";
  return css.replace(
    /(^|[{}])\s*([^@{}][^{}]*)\{/g,
    (_match, boundary: string, selectors: string) => {
      const scoped = splitSelectorList(selectors)
        .map((selector) => selector.trim())
        .filter(Boolean)
        .map((selector) => {
          if (selector.startsWith(scopeSelector)) return selector;
          if (
            selector === ":root" ||
            selector === "html" ||
            selector === "body"
          )
            return scopeSelector;
          return `${scopeSelector} ${selector}`;
        })
        .join(", ");
      return `${boundary} ${scoped} {`;
    },
  );
}

function splitSelectorList(selectors: string): string[] {
  const parts: string[] = [];
  let current = "";
  let parenDepth = 0;
  let bracketDepth = 0;
  let quote: '"' | "'" | null = null;
  let escaped = false;

  for (const char of selectors) {
    current += char;
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === "\\") {
      escaped = true;
      continue;
    }
    if (quote) {
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === "[") {
      bracketDepth += 1;
      continue;
    }
    if (char === "]") {
      bracketDepth = Math.max(0, bracketDepth - 1);
      continue;
    }
    if (char === "(") {
      parenDepth += 1;
      continue;
    }
    if (char === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
      continue;
    }
    if (char === "," && parenDepth === 0 && bracketDepth === 0) {
      parts.push(current.slice(0, -1));
      current = "";
    }
  }

  parts.push(current);
  return parts;
}

function sanitizeTree(
  root: ParentNode,
  blockedTags: string,
  options?: SanitizeElementOptions,
): boolean {
  let changed = false;
  root.querySelectorAll(blockedTags).forEach((el) => {
    el.remove();
    changed = true;
  });
  root.querySelectorAll<HTMLElement>("*").forEach((el) => {
    if (animatesLinkTarget(el)) {
      el.remove();
      changed = true;
      return;
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const isRuntimeDirective =
        name.startsWith("@") ||
        name.startsWith("x-on:") ||
        name.startsWith(":on") ||
        name.startsWith("x-bind:on") ||
        name === ":style" ||
        name === "x-bind:style";
      if (
        name.startsWith("on") ||
        (options?.stripRuntimeDirectives && isRuntimeDirective) ||
        (URL_ATTRS.has(name) && !isSafeUrl(attr.value)) ||
        (name === "style" && DANGEROUS_STYLE.test(attr.value))
      ) {
        el.removeAttribute(attr.name);
        changed = true;
        continue;
      }
      if (name === "class" && options?.stripWireframeThemeClasses) {
        const next = stripWireframeThemeClasses(attr.value);
        if (next) {
          el.setAttribute(attr.name, next);
        } else {
          el.removeAttribute(attr.name);
        }
      }
    }
    if (el instanceof HTMLTemplateElement) {
      if (sanitizeTree(el.content, blockedTags, options)) changed = true;
    }
  });
  return changed;
}

const MAX_SANITIZE_PASSES = 5;

// Serializing a tree and parsing it again can produce a different tree, so the
// returned string is one whose own parse needed no change. The inert <div>
// parses it exactly as the block's innerHTML will.
function sanitizeFragment(
  html: string,
  sanitize: (root: HTMLElement) => boolean,
): string {
  const inert = new DOMParser().parseFromString("<!doctype html>", "text/html");
  let out = html;
  for (let pass = 0; pass <= MAX_SANITIZE_PASSES; pass += 1) {
    const root = inert.createElement("div");
    root.innerHTML = out;
    const changed = sanitize(root);
    if (pass > 0 && !changed) return out;
    out = root.innerHTML;
  }
  return "";
}
