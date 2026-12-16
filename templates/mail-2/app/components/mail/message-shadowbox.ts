import createDOMPurify, { type DOMPurify } from "dompurify";

export const SHADOW_HTML_CLASS = "mail-shadow-html";
export const SHADOW_BODY_CLASS = "mail-shadow-body";

export function isSafeImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (/^data:image\/(?:png|gif|jpeg|webp);base64,/i.test(trimmed)) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function isSafeLinkUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return ["http:", "https:", "mailto:"].includes(url.protocol);
  } catch {
    return false;
  }
}

const FORBID_TAGS = [
  "script",
  "noscript",
  "iframe",
  "frame",
  "frameset",
  "object",
  "embed",
  "applet",
  "portal",
  "fencedframe",
  "base",
  "meta",
  "link",
  "form",
  "template",
  "slot",
  "animate",
  "animatecolor",
  "animatemotion",
  "animatetransform",
  "set",
  "foreignobject",
];

const FORBID_ATTR = [
  "action",
  "formaction",
  "form",
  "srcset",
  "imagesrcset",
  "srcdoc",
  "background",
  "poster",
  "ping",
  "download",
  "attributionsrc",
  "contenteditable",
  "autofocus",
  "tabindex",
  "autoplay",
  "target",
  "xlink:href",
  "attributename",
  "shadowrootmode",
  "popover",
  "popovertarget",
  "is",
];

const HOST_REACHING_SELECTOR = /:host|::?slotted|::?part\b|:scope|&/i;
const URL_FUNCTION =
  /url\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^)"'\s]*))\s*\)/gi;
const UNSAFE_CSS_VALUE =
  /expression\s*\(|javascript:|vbscript:|-moz-binding|(?:^|[^a-z-])(?:-webkit-)?image-set\(|(?:^|[^a-z-])src\(|(?:^|[^a-z-])(?:-moz-)?element\(/i;

function cssValue(property: string, value: string): string | null {
  const name = property.toLowerCase();
  if (name === "behavior" || name === "-moz-binding") return null;
  if (UNSAFE_CSS_VALUE.test(value)) return null;
  if (name.startsWith("--") && /[{};]/.test(value)) return null;
  const functions = value.toLowerCase().split("url(").length - 1;
  let matched = 0;
  for (const match of value.matchAll(URL_FUNCTION)) {
    matched += 1;
    const url = (match[1] ?? match[2] ?? match[3] ?? "").replace(
      /\\(.)/g,
      "$1",
    );
    if (!isSafeImageUrl(url)) return null;
  }
  if (matched !== functions) return null;
  if (name === "position" && value.trim().toLowerCase() === "fixed")
    return "absolute";
  return value;
}

export function sanitizeDeclarations(style: CSSStyleDeclaration): string {
  const out: string[] = [];
  for (let index = 0; index < style.length; index += 1) {
    const property = style.item(index);
    if (!property) continue;
    const value = cssValue(property, style.getPropertyValue(property));
    if (value === null || value === "") continue;
    const important = style.getPropertyPriority(property) ? " !important" : "";
    out.push(`${property}:${value}${important}`);
  }
  return out.join(";");
}

function rewriteSelector(selector: string): string | null {
  if (HOST_REACHING_SELECTOR.test(selector)) return null;
  return selector
    .replace(/:root(?![\w-])/gi, `.${SHADOW_HTML_CLASS}`)
    .replace(/(^|[\s,>+~(])html(?![\w-])/gi, `$1.${SHADOW_HTML_CLASS}`)
    .replace(/(^|[\s,>+~(])body(?![\w-])/gi, `$1.${SHADOW_BODY_CLASS}`);
}

type RuleLike = CSSRule & {
  selectorText?: string;
  style?: CSSStyleDeclaration;
  cssRules?: CSSRuleList;
  media?: MediaList;
  conditionText?: string;
  name?: string;
  keyText?: string;
};

function serializeRules(rules: CSSRuleList | undefined): string {
  if (!rules) return "";
  let out = "";
  for (const rule of Array.from(rules) as RuleLike[])
    out += serializeRule(rule);
  return out;
}

const RULE_KIND_BY_TYPE: Record<number, string> = {
  1: "CSSStyleRule",
  4: "CSSMediaRule",
  7: "CSSKeyframesRule",
  12: "CSSSupportsRule",
};

function ruleKind(rule: RuleLike): string {
  return RULE_KIND_BY_TYPE[rule.type] ?? rule.constructor?.name ?? "";
}

function serializeRule(rule: RuleLike): string {
  switch (ruleKind(rule)) {
    case "CSSStyleRule": {
      if (!rule.style || typeof rule.selectorText !== "string") return "";
      const selector = rewriteSelector(rule.selectorText);
      if (!selector) return "";
      const declarations = sanitizeDeclarations(rule.style);
      return declarations ? `${selector}{${declarations}}` : "";
    }
    case "CSSMediaRule": {
      const inner = serializeRules(rule.cssRules);
      const media = rule.media?.mediaText ?? "";
      if (!inner || /[{};]/.test(media)) return "";
      return media ? `@media ${media}{${inner}}` : inner;
    }
    case "CSSSupportsRule": {
      const inner = serializeRules(rule.cssRules);
      const condition = rule.conditionText ?? "";
      if (!inner || !condition || /[{};]/.test(condition)) return "";
      return `@supports ${condition}{${inner}}`;
    }
    case "CSSKeyframesRule": {
      const name = rule.name ?? "";
      if (!/^[a-z_-][\w-]*$/i.test(name)) return "";
      let frames = "";
      for (const frame of Array.from(rule.cssRules ?? []) as RuleLike[]) {
        const key = frame.keyText ?? "";
        if (!frame.style || !/^[\d.%,\sa-z]+$/i.test(key)) continue;
        frames += `${key}{${sanitizeDeclarations(frame.style)}}`;
      }
      return frames ? `@keyframes ${name}{${frames}}` : "";
    }
    default:
      return "";
  }
}

function parseStyleSheet(css: string): CSSRuleList | null {
  if (typeof CSSStyleSheet !== "function") return null;
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    return sheet.cssRules;
  } catch {
    return null;
  }
}

export function sanitizeMessageCss(css: string): string {
  const rules = parseStyleSheet(
    css.replace(/^\s*<!--/, "").replace(/-->\s*$/, ""),
  );
  return rules ? serializeRules(rules) : "";
}

let purifier: { window: Window; instance: DOMPurify | null } | null = null;

const PROBE_HTML =
  '<p>a</p><script>x</script><img src="x" onerror="y"><b>c</b>';
const PROBE_EXPECTED = '<p>a</p><img src="x"><b>c</b>';

function messagePurifier(): DOMPurify | null {
  if (typeof window === "undefined") return null;
  if (purifier?.window === window) return purifier.instance;
  const instance = createDOMPurify(window);
  if (
    !instance.isSupported ||
    instance.sanitize(PROBE_HTML, { FORCE_BODY: true }) !== PROBE_EXPECTED
  ) {
    purifier = { window, instance: null };
    return null;
  }
  instance.addHook("uponSanitizeElement", (node, data) => {
    if (data.tagName === "style" && node.textContent) {
      node.textContent = sanitizeMessageCss(node.textContent);
    }
  });
  instance.addHook("uponSanitizeAttribute", (node, data) => {
    const element = node as Element;
    const tag = element.localName?.toLowerCase();
    const name = data.attrName.toLowerCase();
    if (name.startsWith("on")) {
      data.keepAttr = false;
    } else if (name === "href") {
      data.keepAttr = tag === "a" && isSafeLinkUrl(data.attrValue);
    } else if (name === "src") {
      data.keepAttr = tag === "img" && isSafeImageUrl(data.attrValue);
    } else if (name === "style") {
      const style = (element as HTMLElement).style;
      const value = style ? sanitizeDeclarations(style) : "";
      if (value) data.attrValue = value;
      else data.keepAttr = false;
    }
  });
  instance.addHook("afterSanitizeAttributes", (node) => {
    const element = node as Element;
    const tag = element.localName?.toLowerCase();
    if (tag === "a" && element.hasAttribute("href")) {
      element.setAttribute("target", "_blank");
      element.setAttribute("rel", "noopener noreferrer");
    } else if (tag === "img" && element.hasAttribute("src")) {
      element.setAttribute("referrerpolicy", "no-referrer");
    } else if (
      tag === "input" ||
      tag === "button" ||
      tag === "select" ||
      tag === "textarea"
    ) {
      element.setAttribute("disabled", "");
    }
  });
  purifier = { window, instance };
  return instance;
}

export function sanitizeMessageHtml(html: string): string {
  const instance = messagePurifier();
  if (!instance) return "";
  return instance.sanitize(html, {
    FORCE_BODY: true,
    FORBID_TAGS,
    FORBID_ATTR,
    ALLOW_UNKNOWN_PROTOCOLS: false,
    ALLOW_DATA_ATTR: true,
    KEEP_CONTENT: true,
  });
}

export const MESSAGE_SHADOW_CSS = [
  `.${SHADOW_HTML_CLASS},.${SHADOW_BODY_CLASS}{margin:0;padding:0;overflow-wrap:anywhere}`,
  `.${SHADOW_HTML_CLASS}{position:relative;isolation:isolate;overflow:clip;outline:none;white-space:normal}`,
  `.${SHADOW_BODY_CLASS}{display:flow-root;position:relative;isolation:isolate;overflow:clip}`,
  ``,
  `.${SHADOW_BODY_CLASS}[data-normalize]{white-space:normal}`,
  `:where(.${SHADOW_BODY_CLASS}[data-normalize]) [data-mail-blank-line]{height:1lh!important;min-height:0!important;margin-block:0!important;padding-block:0!important;overflow:hidden}`,
  `:where(.${SHADOW_BODY_CLASS}[data-normalize]) :is(p,div):not(pre *,code *,table *){white-space:normal!important;line-height:inherit!important;margin-block:0!important}`,
  `:where(.${SHADOW_BODY_CLASS}[data-normalize]) p:not(pre *,code *,table *,[data-mail-blank-line],:has(+[data-mail-blank-line])){margin-block-end:.5em!important}`,
  ``,
  ``,
  `img{max-width:100%;height:auto}`,
  `img:not([src]){min-height:24px;opacity:0}`,
  ``,
  ``,
  `.${SHADOW_HTML_CLASS} img:is([width="1"],[height="1"]){display:none}`,
  ``,
  `details[data-mail-quote]>summary{cursor:pointer;list-style:none;opacity:.6}`,
  `details[data-mail-quote]>summary::-webkit-details-marker{display:none}`,
].join(" ");

export function messageShadowRoots(scope: ParentNode): ShadowRoot[] {
  return Array.from(
    scope.querySelectorAll<HTMLElement>(".mail-message-html"),
    (host) => host.shadowRoot,
  ).filter((root): root is ShadowRoot => Boolean(root));
}
