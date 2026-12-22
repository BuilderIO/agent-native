(function () {
  "use strict";

  const CONTROLLER_KEY = "__anRedesignController";
  const STORAGE_KEY = "browserTools.redesign.v1";
  const STYLE_ID = "an-redesign-style";
  const UI_ATTR = "data-an-redesign-ui";
  const MAX_ELEMENTS = 32;
  const MAX_SELECTOR_LENGTH = 220;
  const MAX_SELECTOR_SEGMENTS = 8;

  const FORBIDDEN_ROOT_TAGS = new Set([
    "html",
    "head",
    "body",
    "script",
    "style",
    "meta",
    "link",
    "title",
  ]);

  const THEMES = {
    original: null,
    paper: {
      scheme: "light",
      bg: "#f6f1e7",
      surface: "#efe7d8",
      text: "#221f1a",
      muted: "#5c5448",
      border: "#d9cebc",
      link: "#8a4b14",
    },
    midnight: {
      scheme: "dark",
      bg: "#0f131a",
      surface: "#171d27",
      text: "#e6ebf5",
      muted: "#9aa7bd",
      border: "#2a3446",
      link: "#8fb4ff",
    },
    nordic: {
      scheme: "light",
      bg: "#f8fafc",
      surface: "#eef2f6",
      text: "#0f172a",
      muted: "#475569",
      border: "#d7e0ea",
      link: "#1d4ed8",
    },
    forest: {
      scheme: "dark",
      bg: "#0f1915",
      surface: "#16241f",
      text: "#e4efe9",
      muted: "#98b2a5",
      border: "#273d34",
      link: "#6ee7b7",
    },
    "high-contrast": {
      scheme: "dark",
      bg: "#09090b",
      surface: "#141418",
      text: "#ffffff",
      muted: "#d4d4d8",
      border: "#71717a",
      link: "#7dd3fc",
    },
  };

  const ACCENTS = {
    default: null,
    cobalt: { light: "#3653ba", dark: "#8fb4ff" },
    emerald: { light: "#0f766e", dark: "#5eead4" },
    amber: { light: "#b45309", dark: "#fbbf24" },
    rose: { light: "#be123c", dark: "#fda4af" },
    violet: { light: "#6d28d9", dark: "#c4b5fd" },
  };

  const FONTS = {
    default: "",
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    serif:
      '"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif',
    georgia: 'Georgia, Cambria, "Times New Roman", serif',
    humanist: 'Optima, Candara, "Noto Sans", sans-serif',
    mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  };

  const LINE_HEIGHTS = {
    default: "",
    snug: "1.4",
    relaxed: "1.7",
    airy: "1.95",
  };

  const READING_WIDTHS = {
    full: "",
    wide: "1040px",
    focus: "760px",
    narrow: "640px",
  };

  const DENSITIES = new Set(["default", "compact", "roomy"]);
  const CORNERS = new Set(["default", "soft", "sharp"]);
  const RESTYLE_PRESETS = new Set([
    "card",
    "highlight",
    "muted",
    "large",
    "compact",
  ]);
  const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
  const TAG_RE = /^[a-z][a-z0-9-]{0,31}$/;
  const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/;
  const SEGMENT_RE =
    /^(?:[a-z][a-z0-9-]{0,31})?(?:#[A-Za-z_][A-Za-z0-9_-]{0,63}|\.[A-Za-z_][A-Za-z0-9_-]{0,63}|:nth-of-type\([1-9][0-9]{0,3}\))*$/;

  function defaultConfig() {
    return {
      enabled: true,
      theme: "original",
      accent: "default",
      font: "default",
      fontScale: 100,
      lineHeight: "default",
      readingWidth: "full",
      density: "default",
      corners: "default",
      hideSidebars: false,
      hideSticky: false,
      hideBanners: false,
      hideComments: false,
      calmMotion: false,
      dimMedia: false,
      grayscale: false,
      elements: [],
    };
  }

  function sanitizeLabel(text) {
    if (typeof text !== "string") return "Element";
    const cleaned = text.replace(/\s+/g, " ").trim().slice(0, 48);
    return cleaned || "Element";
  }

  function sanitizeSelector(selector) {
    if (typeof selector !== "string") return null;
    const trimmed = selector.trim();
    if (!trimmed || trimmed.length > MAX_SELECTOR_LENGTH) return null;
    if (/[{};@\\"'`<>/]/.test(trimmed)) return null;
    const rawSegments = trimmed.split(">");
    if (rawSegments.length === 0 || rawSegments.length > MAX_SELECTOR_SEGMENTS)
      return null;
    const normalized = [];
    for (let i = 0; i < rawSegments.length; i += 1) {
      const seg = rawSegments[i].trim();
      if (!seg || !SEGMENT_RE.test(seg)) return null;
      const hasAnchor =
        /^[a-z]/.test(seg) || seg.includes("#") || seg.includes(".");
      if (!hasAnchor) return null;
      normalized.push(seg);
    }
    const last = normalized[normalized.length - 1];
    const lastTagMatch = last.match(/^[a-z][a-z0-9-]*/);
    if (lastTagMatch && FORBIDDEN_ROOT_TAGS.has(lastTagMatch[0])) return null;
    return normalized.join(" > ");
  }

  function normalizeAccent(value) {
    if (typeof value !== "string") return "default";
    if (Object.prototype.hasOwnProperty.call(ACCENTS, value)) return value;
    if (HEX_COLOR_RE.test(value)) return value.toLowerCase();
    return "default";
  }

  function normalizeFontScale(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 100;
    const stepped = Math.round(num / 5) * 5;
    return Math.min(140, Math.max(85, stepped));
  }

  function normalizeConfig(raw) {
    const base = defaultConfig();
    if (!raw || typeof raw !== "object") return base;
    base.enabled = raw.enabled !== false;
    if (
      typeof raw.theme === "string" &&
      Object.prototype.hasOwnProperty.call(THEMES, raw.theme)
    ) {
      base.theme = raw.theme;
    }
    base.accent = normalizeAccent(raw.accent);
    if (
      typeof raw.font === "string" &&
      Object.prototype.hasOwnProperty.call(FONTS, raw.font)
    ) {
      base.font = raw.font;
    }
    base.fontScale = normalizeFontScale(raw.fontScale);
    if (
      typeof raw.lineHeight === "string" &&
      Object.prototype.hasOwnProperty.call(LINE_HEIGHTS, raw.lineHeight)
    ) {
      base.lineHeight = raw.lineHeight;
    }
    if (
      typeof raw.readingWidth === "string" &&
      Object.prototype.hasOwnProperty.call(READING_WIDTHS, raw.readingWidth)
    ) {
      base.readingWidth = raw.readingWidth;
    }
    if (typeof raw.density === "string" && DENSITIES.has(raw.density)) {
      base.density = raw.density;
    }
    if (typeof raw.corners === "string" && CORNERS.has(raw.corners)) {
      base.corners = raw.corners;
    }
    base.hideSidebars = Boolean(raw.hideSidebars);
    base.hideSticky = Boolean(raw.hideSticky);
    base.hideBanners = Boolean(raw.hideBanners);
    base.hideComments = Boolean(raw.hideComments);
    base.calmMotion = Boolean(raw.calmMotion);
    base.dimMedia = Boolean(raw.dimMedia);
    base.grayscale = Boolean(raw.grayscale);
    if (Array.isArray(raw.elements)) {
      const seen = new Set();
      for (const item of raw.elements) {
        if (base.elements.length >= MAX_ELEMENTS) break;
        if (!item || typeof item !== "object") continue;
        const selector = sanitizeSelector(item.selector);
        if (!selector || seen.has(selector)) continue;
        seen.add(selector);
        const action = item.action === "restyle" ? "restyle" : "hide";
        const preset =
          typeof item.preset === "string" && RESTYLE_PRESETS.has(item.preset)
            ? item.preset
            : "card";
        const id =
          typeof item.id === "string" && IDENT_RE.test(item.id)
            ? item.id
            : "el-" + (base.elements.length + 1);
        base.elements.push({
          id,
          selector,
          label: sanitizeLabel(item.label),
          action,
          preset,
        });
      }
    }
    return base;
  }

  function isDefaultConfig(raw) {
    const c = normalizeConfig(raw);
    return (
      c.theme === "original" &&
      c.accent === "default" &&
      c.font === "default" &&
      c.fontScale === 100 &&
      c.lineHeight === "default" &&
      c.readingWidth === "full" &&
      c.density === "default" &&
      c.corners === "default" &&
      !c.hideSidebars &&
      !c.hideSticky &&
      !c.hideBanners &&
      !c.hideComments &&
      !c.calmMotion &&
      !c.dimMedia &&
      !c.grayscale &&
      c.elements.length === 0
    );
  }

  function resolveAccentColor(accent, scheme) {
    if (accent === "default") return "";
    if (HEX_COLOR_RE.test(accent)) return accent;
    const preset = ACCENTS[accent];
    if (!preset) return "";
    return scheme === "dark" ? preset.dark : preset.light;
  }

  function compileSiteCss(raw) {
    const config = normalizeConfig(raw);
    if (!config.enabled || isDefaultConfig(config)) return "";
    const rules = [];
    const uiGuard = ":not([" + UI_ATTR + "])";
    const theme = THEMES[config.theme];
    const scheme = theme ? theme.scheme : "light";
    const accentColor = resolveAccentColor(config.accent, scheme);
    const linkColor = accentColor || (theme ? theme.link : "");

    if (theme) {
      rules.push(
        "html, body { background-color: " +
          theme.bg +
          " !important; color: " +
          theme.text +
          " !important; color-scheme: " +
          theme.scheme +
          " !important; }",
      );
      rules.push(
        "main" +
          uiGuard +
          ", article" +
          uiGuard +
          ", section" +
          uiGuard +
          ", header" +
          uiGuard +
          ", footer" +
          uiGuard +
          ", nav" +
          uiGuard +
          ", aside" +
          uiGuard +
          " { background-color: " +
          theme.bg +
          " !important; color: " +
          theme.text +
          " !important; border-color: " +
          theme.border +
          " !important; }",
      );
      rules.push(
        "p" +
          uiGuard +
          ", li" +
          uiGuard +
          ", h1" +
          uiGuard +
          ", h2" +
          uiGuard +
          ", h3" +
          uiGuard +
          ", h4" +
          uiGuard +
          ", h5" +
          uiGuard +
          ", h6" +
          uiGuard +
          ", label" +
          uiGuard +
          ", dt" +
          uiGuard +
          ", dd" +
          uiGuard +
          ", figcaption" +
          uiGuard +
          " { color: " +
          theme.text +
          " !important; }",
      );
      rules.push(
        "small" +
          uiGuard +
          ", time" +
          uiGuard +
          ", caption" +
          uiGuard +
          " { color: " +
          theme.muted +
          " !important; }",
      );
      rules.push(
        "pre" +
          uiGuard +
          ", code" +
          uiGuard +
          ", blockquote" +
          uiGuard +
          ", table" +
          uiGuard +
          ", th" +
          uiGuard +
          ", td" +
          uiGuard +
          ", input" +
          uiGuard +
          ", textarea" +
          uiGuard +
          ", select" +
          uiGuard +
          ", button" +
          uiGuard +
          " { background-color: " +
          theme.surface +
          " !important; color: " +
          theme.text +
          " !important; border-color: " +
          theme.border +
          " !important; }",
      );
      rules.push(
        "hr" + uiGuard + " { border-color: " + theme.border + " !important; }",
      );
    }

    if (linkColor) {
      rules.push(
        "a" +
          uiGuard +
          ", a" +
          uiGuard +
          ":visited { color: " +
          linkColor +
          " !important; }",
      );
    }

    if (accentColor) {
      rules.push(
        ":focus-visible" +
          uiGuard +
          " { outline-color: " +
          accentColor +
          " !important; }",
      );
      rules.push(
        "blockquote" +
          uiGuard +
          " { border-left-color: " +
          accentColor +
          " !important; }",
      );
      rules.push(
        "::selection { background-color: " +
          accentColor +
          " !important; color: #ffffff !important; }",
      );
    }

    const fontStack = FONTS[config.font];
    if (fontStack) {
      rules.push(
        "body, p" +
          uiGuard +
          ", li" +
          uiGuard +
          ", h1" +
          uiGuard +
          ", h2" +
          uiGuard +
          ", h3" +
          uiGuard +
          ", h4" +
          uiGuard +
          ", h5" +
          uiGuard +
          ", h6" +
          uiGuard +
          ", article" +
          uiGuard +
          ", main" +
          uiGuard +
          ", blockquote" +
          uiGuard +
          ", input" +
          uiGuard +
          ", textarea" +
          uiGuard +
          ", button" +
          uiGuard +
          " { font-family: " +
          fontStack +
          " !important; }",
      );
    }

    if (config.fontScale !== 100) {
      rules.push("html { font-size: " + config.fontScale + "% !important; }");
    }

    const lineHeight = LINE_HEIGHTS[config.lineHeight];
    if (lineHeight) {
      rules.push(
        "body, p" +
          uiGuard +
          ", li" +
          uiGuard +
          ", article" +
          uiGuard +
          ", blockquote" +
          uiGuard +
          " { line-height: " +
          lineHeight +
          " !important; }",
      );
    }

    const readingWidth = READING_WIDTHS[config.readingWidth];
    if (readingWidth) {
      rules.push(
        "main" +
          uiGuard +
          ", article" +
          uiGuard +
          ', [role="main"]' +
          uiGuard +
          " { max-width: " +
          readingWidth +
          " !important; margin-inline: auto !important; }",
      );
      rules.push(
        'body:not(:has(main, article, [role="main"])) { max-width: ' +
          readingWidth +
          " !important; margin-inline: auto !important; padding-inline: 24px !important; }",
      );
    }

    if (config.density === "compact") {
      rules.push(
        "p" +
          uiGuard +
          ", li" +
          uiGuard +
          " { margin-block: 0.45em !important; } section" +
          uiGuard +
          ", article" +
          uiGuard +
          " { padding-block: 10px !important; }",
      );
    } else if (config.density === "roomy") {
      rules.push(
        "p" +
          uiGuard +
          ", li" +
          uiGuard +
          " { margin-block: 1.15em !important; } section" +
          uiGuard +
          ", article" +
          uiGuard +
          " { padding-block: 24px !important; }",
      );
    }

    if (config.corners === "soft") {
      rules.push(
        "button" +
          uiGuard +
          ", input" +
          uiGuard +
          ", select" +
          uiGuard +
          ", textarea" +
          uiGuard +
          ", img" +
          uiGuard +
          ", pre" +
          uiGuard +
          ", blockquote" +
          uiGuard +
          " { border-radius: 12px !important; }",
      );
    } else if (config.corners === "sharp") {
      rules.push(
        "button" +
          uiGuard +
          ", input" +
          uiGuard +
          ", select" +
          uiGuard +
          ", textarea" +
          uiGuard +
          ", img" +
          uiGuard +
          ", pre" +
          uiGuard +
          ", blockquote" +
          uiGuard +
          " { border-radius: 0px !important; }",
      );
    }

    if (config.hideSidebars) {
      rules.push(
        "aside" +
          uiGuard +
          ', [role="complementary"]' +
          uiGuard +
          ', [class*="sidebar" i]' +
          uiGuard +
          ', [id*="sidebar" i]' +
          uiGuard +
          " { display: none !important; }",
      );
    }

    if (config.hideSticky) {
      rules.push(
        "header" +
          uiGuard +
          ", nav" +
          uiGuard +
          ', [class*="sticky" i]' +
          uiGuard +
          ', [class*="fixed" i]' +
          uiGuard +
          " { position: static !important; }",
      );
    }

    if (config.hideBanners) {
      rules.push(
        '[class*="promo" i]' +
          uiGuard +
          ', [class*="announcement" i]' +
          uiGuard +
          ', [class*="newsletter" i]' +
          uiGuard +
          ', [class*="cookie" i]' +
          uiGuard +
          ', [id*="cookie" i]' +
          uiGuard +
          ', [class*="paywall" i]' +
          uiGuard +
          ', [class*="ad-banner" i]' +
          uiGuard +
          ', [aria-label*="advertisement" i]' +
          uiGuard +
          " { display: none !important; }",
      );
    }

    if (config.hideComments) {
      rules.push(
        "#comments" +
          uiGuard +
          ", .comments" +
          uiGuard +
          ', [id*="comment-section" i]' +
          uiGuard +
          ', [class*="comment-list" i]' +
          uiGuard +
          ', [data-testid*="comment" i]' +
          uiGuard +
          " { display: none !important; }",
      );
    }

    if (config.calmMotion) {
      rules.push(
        "*, *::before, *::after { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; transition-duration: 0.001ms !important; scroll-behavior: auto !important; }",
      );
    }

    if (config.dimMedia) {
      rules.push(
        "img" +
          uiGuard +
          ", video" +
          uiGuard +
          ", picture" +
          uiGuard +
          " { opacity: 0.82 !important; filter: brightness(0.88) !important; }",
      );
      rules.push(
        "img" +
          uiGuard +
          ":hover, video" +
          uiGuard +
          ":hover, picture" +
          uiGuard +
          ":hover { opacity: 1 !important; filter: none !important; }",
      );
    }

    if (config.grayscale) {
      rules.push("html { filter: grayscale(1) !important; }");
    }

    const effectiveAccent = accentColor || (theme ? theme.link : "#3653ba");
    for (const rule of config.elements) {
      const sel = sanitizeSelector(rule.selector);
      if (!sel) continue;
      if (rule.action === "hide") {
        rules.push(sel + " { display: none !important; }");
      } else if (rule.preset === "highlight") {
        rules.push(
          sel +
            " { padding: 12px 14px !important; border-radius: 10px !important; border-left: 4px solid " +
            effectiveAccent +
            " !important; background-color: color-mix(in srgb, " +
            effectiveAccent +
            " 12%, transparent) !important; }",
        );
      } else if (rule.preset === "muted") {
        rules.push(
          sel +
            " { opacity: 0.55 !important; filter: saturate(0.5) !important; } " +
            sel +
            ":hover { opacity: 0.95 !important; filter: none !important; }",
        );
      } else if (rule.preset === "large") {
        rules.push(
          sel +
            " { font-size: 1.2em !important; line-height: 1.6 !important; }",
        );
      } else if (rule.preset === "compact") {
        rules.push(
          sel +
            " { font-size: 0.9em !important; padding: 6px 8px !important; margin-block: 4px !important; }",
        );
      } else {
        rules.push(
          sel +
            " { padding: 16px !important; border-radius: 14px !important; border: 1px solid color-mix(in srgb, currentColor 18%, transparent) !important; background-color: color-mix(in srgb, currentColor 5%, transparent) !important; }",
        );
      }
    }

    return rules.join("\n");
  }

  function getExt() {
    return globalThis.browser || globalThis.chrome || null;
  }

  function storageGet(ext, key) {
    if (!ext || !ext.storage || !ext.storage.local) return Promise.resolve({});
    try {
      const result = ext.storage.local.get(key);
      if (result && typeof result.then === "function") return result;
    } catch {
      return Promise.resolve({});
    }
    return new Promise((resolve) => {
      try {
        ext.storage.local.get(key, (items) => resolve(items || {}));
      } catch {
        resolve({});
      }
    });
  }

  function storageSet(ext, items) {
    if (!ext || !ext.storage || !ext.storage.local) return Promise.resolve();
    try {
      const result = ext.storage.local.set(items);
      if (result && typeof result.then === "function") return result;
    } catch {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      try {
        ext.storage.local.set(items, () => resolve());
      } catch {
        resolve();
      }
    });
  }

  function isOwnUi(node) {
    if (!node || typeof node !== "object") return false;
    if (typeof node.closest === "function") {
      try {
        return Boolean(node.closest("[" + UI_ATTR + "]"));
      } catch {
        // Fall through to parent traversal when fake DOM omits attribute selector matching.
      }
    }
    let cur = node;
    while (cur) {
      if (typeof cur.getAttribute === "function" && cur.getAttribute(UI_ATTR))
        return true;
      cur = cur.parentElement || cur.parentNode || null;
    }
    return false;
  }

  function queryMatchCount(selector) {
    if (
      typeof document === "undefined" ||
      typeof document.querySelectorAll !== "function"
    ) {
      return 1;
    }
    try {
      return document.querySelectorAll(selector).length;
    } catch {
      return 0;
    }
  }

  function getNthOfType(el) {
    const parent = el.parentElement;
    if (!parent || !parent.children) return 1;
    let index = 0;
    const tag = String(el.tagName || "").toLowerCase();
    for (let i = 0; i < parent.children.length; i += 1) {
      const child = parent.children[i];
      if (String(child.tagName || "").toLowerCase() === tag) {
        index += 1;
      }
      if (child === el) return index;
    }
    return 1;
  }

  function countSameTagSiblings(el) {
    const parent = el.parentElement;
    if (!parent || !parent.children) return 1;
    const tag = String(el.tagName || "").toLowerCase();
    let count = 0;
    for (let i = 0; i < parent.children.length; i += 1) {
      if (String(parent.children[i].tagName || "").toLowerCase() === tag)
        count += 1;
    }
    return count;
  }

  function buildElementSegment(el) {
    const tag = String(el.tagName || "").toLowerCase();
    if (!TAG_RE.test(tag)) return null;
    const id = typeof el.id === "string" ? el.id.trim() : "";
    if (id && IDENT_RE.test(id)) {
      return tag + "#" + id;
    }
    let seg = tag;
    const classStr = typeof el.className === "string" ? el.className : "";
    if (classStr) {
      const classes = classStr
        .split(/\s+/)
        .map((c) => c.trim())
        .filter((c) => IDENT_RE.test(c) && !c.startsWith("an-redesign"));
      for (let i = 0; i < Math.min(2, classes.length); i += 1) {
        seg += "." + classes[i];
      }
    }
    if (countSameTagSiblings(el) > 1) {
      seg += ":nth-of-type(" + getNthOfType(el) + ")";
    }
    return seg;
  }

  function buildSafeSelector(el) {
    if (!el || typeof el !== "object") return null;
    let target = el;
    while (target && !target.tagName && target.parentElement) {
      target = target.parentElement;
    }
    if (!target || !target.tagName) return null;
    const targetTag = String(target.tagName).toLowerCase();
    if (FORBIDDEN_ROOT_TAGS.has(targetTag)) return null;

    const directId = typeof target.id === "string" ? target.id.trim() : "";
    if (directId && IDENT_RE.test(directId) && TAG_RE.test(targetTag)) {
      const byId = sanitizeSelector(targetTag + "#" + directId);
      if (byId && queryMatchCount(byId) === 1) return byId;
    }

    const parts = [];
    let cur = target;
    let depth = 0;
    while (cur && depth < MAX_SELECTOR_SEGMENTS) {
      const tag = String(cur.tagName || "").toLowerCase();
      if (!tag || tag === "html" || tag === "body" || tag === "head") break;
      const seg = buildElementSegment(cur);
      if (!seg) break;
      parts.unshift(seg);
      const candidate = sanitizeSelector(parts.join(" > "));
      if (candidate && queryMatchCount(candidate) === 1) {
        return candidate;
      }
      if (cur.id && IDENT_RE.test(String(cur.id).trim())) break;
      cur = cur.parentElement || null;
      depth += 1;
    }
    return sanitizeSelector(parts.join(" > "));
  }

  function describeElement(el) {
    if (!el || typeof el !== "object") return "Element";
    const aria =
      typeof el.getAttribute === "function"
        ? el.getAttribute("aria-label")
        : null;
    if (aria && aria.trim()) return sanitizeLabel(aria);
    const tag = String(el.tagName || "element").toLowerCase();
    const id =
      typeof el.id === "string" && el.id.trim() ? "#" + el.id.trim() : "";
    const text =
      typeof el.textContent === "string"
        ? el.textContent.replace(/\s+/g, " ").trim()
        : "";
    if (text && text.length <= 32) {
      return sanitizeLabel(tag + ": " + text);
    }
    if (id) return sanitizeLabel(tag + id);
    const role =
      typeof el.getAttribute === "function" ? el.getAttribute("role") : null;
    if (role && role.trim()) return sanitizeLabel(role + " (" + tag + ")");
    return sanitizeLabel(tag);
  }

  function currentOrigin() {
    if (typeof location === "undefined" || !location) return "";
    if (location.protocol !== "http:" && location.protocol !== "https:")
      return "";
    return location.origin || "";
  }

  // Guard against duplicate listeners when re-injected via scripting.executeScript.
  if (globalThis[CONTROLLER_KEY]) {
    return;
  }

  let activeConfig = defaultConfig();
  let pickerState = null;
  let toastState = null;

  function ensureStyleNode() {
    if (typeof document === "undefined") return null;
    let style =
      typeof document.getElementById === "function"
        ? document.getElementById(STYLE_ID)
        : null;
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      style.setAttribute(UI_ATTR, "style");
      const host = document.head || document.documentElement;
      if (host && typeof host.appendChild === "function") {
        host.appendChild(style);
      }
    }
    return style;
  }

  function applyConfig(rawConfig) {
    activeConfig = normalizeConfig(rawConfig);
    const css = compileSiteCss(activeConfig);
    if (typeof document === "undefined") {
      return { ok: true, active: Boolean(css), cssLength: css.length };
    }
    if (!css) {
      const existing =
        typeof document.getElementById === "function"
          ? document.getElementById(STYLE_ID)
          : null;
      if (existing && typeof existing.remove === "function") {
        existing.remove();
      }
      return { ok: true, active: false, cssLength: 0 };
    }
    const style = ensureStyleNode();
    if (style) style.textContent = css;
    return { ok: true, active: true, cssLength: css.length };
  }

  function dismissToast() {
    if (!toastState) return;
    if (toastState.timerId && typeof clearTimeout === "function") {
      clearTimeout(toastState.timerId);
    }
    if (toastState.node && typeof toastState.node.remove === "function") {
      toastState.node.remove();
    }
    toastState = null;
  }

  function savePreviewConfig(origin, tabId, config) {
    const ext = getExt();
    if (!ext || !origin) return Promise.resolve();
    return storageGet(ext, STORAGE_KEY).then((items) => {
      const store =
        items && items[STORAGE_KEY] && typeof items[STORAGE_KEY] === "object"
          ? items[STORAGE_KEY]
          : { version: 1, sites: {}, previews: {} };
      const sites =
        store.sites && typeof store.sites === "object" ? store.sites : {};
      const previews =
        store.previews && typeof store.previews === "object"
          ? store.previews
          : {};
      previews[origin] = {
        tabId: typeof tabId === "number" ? tabId : null,
        config: normalizeConfig(config),
        updatedAt: Date.now(),
      };
      return storageSet(ext, {
        [STORAGE_KEY]: { version: 1, sites, previews },
      });
    });
  }

  function showToast(message, onUndo) {
    dismissToast();
    if (typeof document === "undefined" || !document.documentElement) return;
    const bar = document.createElement("div");
    bar.setAttribute(UI_ATTR, "toast");
    Object.assign(bar.style, {
      position: "fixed",
      bottom: "16px",
      right: "16px",
      zIndex: "2147483647",
      display: "flex",
      alignItems: "center",
      gap: "10px",
      padding: "10px 14px",
      borderRadius: "10px",
      background: "#141821",
      color: "#f4f6fb",
      font: "13px/1.4 system-ui, sans-serif",
      boxShadow: "0 10px 30px rgba(0, 0, 0, 0.28)",
      border: "1px solid rgba(255, 255, 255, 0.14)",
    });

    const text = document.createElement("span");
    text.setAttribute(UI_ATTR, "toast-text");
    text.textContent = message;
    bar.appendChild(text);

    if (typeof onUndo === "function") {
      const undoBtn = document.createElement("button");
      undoBtn.type = "button";
      undoBtn.setAttribute(UI_ATTR, "toast-undo");
      undoBtn.textContent = "Undo";
      Object.assign(undoBtn.style, {
        border: "1px solid rgba(255, 255, 255, 0.24)",
        borderRadius: "7px",
        background: "transparent",
        color: "#ffffff",
        padding: "4px 9px",
        cursor: "pointer",
        font: "inherit",
      });
      undoBtn.addEventListener("click", (event) => {
        if (event && typeof event.stopPropagation === "function")
          event.stopPropagation();
        dismissToast();
        onUndo();
      });
      bar.appendChild(undoBtn);
    }

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.setAttribute(UI_ATTR, "toast-close");
    closeBtn.setAttribute("aria-label", "Dismiss notice");
    closeBtn.textContent = "Done";
    Object.assign(closeBtn.style, {
      border: "0",
      borderRadius: "7px",
      background: "#3653ba",
      color: "#ffffff",
      padding: "4px 9px",
      cursor: "pointer",
      font: "inherit",
    });
    closeBtn.addEventListener("click", (event) => {
      if (event && typeof event.stopPropagation === "function")
        event.stopPropagation();
      dismissToast();
    });
    bar.appendChild(closeBtn);

    document.documentElement.appendChild(bar);
    const timerId =
      typeof setTimeout === "function"
        ? setTimeout(() => dismissToast(), 6000)
        : null;
    toastState = { node: bar, timerId };
  }

  function cancelPicker() {
    if (!pickerState) return { ok: true, picking: false };
    const state = pickerState;
    pickerState = null;
    if (
      typeof document !== "undefined" &&
      typeof document.removeEventListener === "function"
    ) {
      document.removeEventListener("mousemove", state.onMove, true);
      document.removeEventListener("click", state.onClick, true);
      document.removeEventListener("keydown", state.onKeyDown, true);
    }
    if (state.box && typeof state.box.remove === "function") state.box.remove();
    if (state.hud && typeof state.hud.remove === "function") state.hud.remove();
    return { ok: true, picking: false };
  }

  function startPicker(options) {
    cancelPicker();
    if (typeof document === "undefined" || !document.documentElement) {
      return { ok: false, picking: false };
    }
    const mode = options && options.mode === "restyle" ? "restyle" : "hide";
    const preset =
      options &&
      typeof options.preset === "string" &&
      RESTYLE_PRESETS.has(options.preset)
        ? options.preset
        : "card";
    const origin = (options && options.origin) || currentOrigin();
    const tabId =
      options && typeof options.tabId === "number" ? options.tabId : null;
    const baseConfig = normalizeConfig(
      options && options.baseConfig ? options.baseConfig : activeConfig,
    );

    const box = document.createElement("div");
    box.setAttribute(UI_ATTR, "highlight");
    Object.assign(box.style, {
      position: "fixed",
      top: "0px",
      left: "0px",
      width: "0px",
      height: "0px",
      pointerEvents: "none",
      zIndex: "2147483646",
      border: "2px solid #3653ba",
      background: "rgba(54, 83, 186, 0.14)",
      borderRadius: "6px",
      display: "none",
      boxSizing: "border-box",
    });

    const hud = document.createElement("div");
    hud.setAttribute(UI_ATTR, "hud");
    Object.assign(hud.style, {
      position: "fixed",
      top: "14px",
      left: "50%",
      transform: "translateX(-50%)",
      zIndex: "2147483647",
      display: "flex",
      alignItems: "center",
      gap: "10px",
      padding: "9px 14px",
      borderRadius: "999px",
      background: "#141821",
      color: "#f4f6fb",
      font: "13px/1.3 system-ui, sans-serif",
      boxShadow: "0 10px 30px rgba(0, 0, 0, 0.3)",
      border: "1px solid rgba(255, 255, 255, 0.16)",
    });

    const hudText = document.createElement("span");
    hudText.setAttribute(UI_ATTR, "hud-label");
    hudText.textContent =
      mode === "hide"
        ? "Click any element to hide it"
        : "Click any element to restyle it";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.setAttribute(UI_ATTR, "hud-cancel");
    cancelBtn.textContent = "Cancel (Esc)";
    Object.assign(cancelBtn.style, {
      border: "1px solid rgba(255, 255, 255, 0.24)",
      borderRadius: "999px",
      background: "transparent",
      color: "#ffffff",
      padding: "4px 10px",
      cursor: "pointer",
      font: "inherit",
    });
    cancelBtn.addEventListener("click", (event) => {
      if (event && typeof event.preventDefault === "function")
        event.preventDefault();
      if (event && typeof event.stopPropagation === "function")
        event.stopPropagation();
      cancelPicker();
    });

    hud.appendChild(hudText);
    hud.appendChild(cancelBtn);
    document.documentElement.appendChild(box);
    document.documentElement.appendChild(hud);

    function onMove(event) {
      const target = event && event.target;
      if (!target || isOwnUi(target)) {
        box.style.display = "none";
        return;
      }
      const tag = String(target.tagName || "").toLowerCase();
      if (!tag || FORBIDDEN_ROOT_TAGS.has(tag)) {
        box.style.display = "none";
        return;
      }
      if (typeof target.getBoundingClientRect === "function") {
        const rect = target.getBoundingClientRect();
        box.style.top = rect.top + "px";
        box.style.left = rect.left + "px";
        box.style.width = rect.width + "px";
        box.style.height = rect.height + "px";
        box.style.display = "block";
      }
      hudText.textContent =
        (mode === "hide" ? "Hide: " : "Restyle: ") + describeElement(target);
    }

    function onClick(event) {
      const target = event && event.target;
      if (!target || isOwnUi(target)) return;
      if (typeof event.preventDefault === "function") event.preventDefault();
      if (typeof event.stopPropagation === "function") event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function")
        event.stopImmediatePropagation();

      const selector = buildSafeSelector(target);
      cancelPicker();
      if (!selector) {
        showToast(
          "That area cannot be selected directly. Try a specific block.",
        );
        return;
      }

      const label = describeElement(target);
      const prevConfig = normalizeConfig(baseConfig);
      const nextElements = prevConfig.elements.filter(
        (item) => item.selector !== selector,
      );
      const ruleId = "el-" + (nextElements.length + 1);
      nextElements.push({
        id: ruleId,
        selector,
        label,
        action: mode,
        preset,
      });
      const nextConfig = normalizeConfig(
        Object.assign({}, prevConfig, {
          enabled: true,
          elements: nextElements.slice(0, MAX_ELEMENTS),
        }),
      );

      applyConfig(nextConfig);
      savePreviewConfig(origin, tabId, nextConfig);

      const actionWord = mode === "hide" ? "Hidden " : "Restyled ";
      showToast(actionWord + label, () => {
        applyConfig(prevConfig);
        savePreviewConfig(origin, tabId, prevConfig);
      });
    }

    function onKeyDown(event) {
      if (event && event.key === "Escape") {
        if (typeof event.preventDefault === "function") event.preventDefault();
        cancelPicker();
      }
    }

    document.addEventListener("mousemove", onMove, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKeyDown, true);
    pickerState = { mode, preset, box, hud, onMove, onClick, onKeyDown };
    return { ok: true, picking: true };
  }

  function clearAll() {
    cancelPicker();
    dismissToast();
    return applyConfig(defaultConfig());
  }

  function applySavedForCurrentOrigin() {
    const origin = currentOrigin();
    const ext = getExt();
    if (!origin || !ext) return Promise.resolve(false);
    return storageGet(ext, STORAGE_KEY).then((items) => {
      const store = items && items[STORAGE_KEY];
      const saved = store && store.sites && store.sites[origin];
      if (!saved || saved.enabled === false) return false;
      const result = applyConfig(saved);
      return result.active;
    });
  }

  function handleMessage(message, sender, sendResponse) {
    const ext = getExt();
    if (
      sender &&
      ext &&
      ext.runtime &&
      ext.runtime.id &&
      sender.id &&
      sender.id !== ext.runtime.id
    ) {
      return undefined;
    }
    if (
      !message ||
      typeof message !== "object" ||
      typeof message.type !== "string"
    ) {
      return undefined;
    }
    if (!message.type.startsWith("an-redesign:")) return undefined;

    if (message.origin && message.origin !== currentOrigin()) return undefined;

    let response;
    if (message.type === "an-redesign:ping") {
      response = {
        ok: true,
        active: Boolean(compileSiteCss(activeConfig)),
        picking: Boolean(pickerState),
        origin: currentOrigin(),
      };
    } else if (message.type === "an-redesign:apply") {
      response = applyConfig(message.config);
    } else if (message.type === "an-redesign:clear") {
      response = clearAll();
    } else if (message.type === "an-redesign:start-pick") {
      response = startPicker(message);
    } else if (message.type === "an-redesign:cancel-pick") {
      response = cancelPicker();
    } else {
      return undefined;
    }

    if (typeof sendResponse === "function") {
      sendResponse(response);
      return false;
    }
    return Promise.resolve(response);
  }

  const ext = getExt();
  if (
    ext &&
    ext.runtime &&
    ext.runtime.onMessage &&
    typeof ext.runtime.onMessage.addListener === "function"
  ) {
    ext.runtime.onMessage.addListener(handleMessage);
  }

  if (
    typeof document !== "undefined" &&
    typeof document.addEventListener === "function"
  ) {
    document.addEventListener("DOMContentLoaded", () => {
      const style =
        typeof document.getElementById === "function"
          ? document.getElementById(STYLE_ID)
          : null;
      if (style && document.head && style.parentNode !== document.head) {
        document.head.appendChild(style);
      }
    });
  }

  applySavedForCurrentOrigin();

  globalThis[CONTROLLER_KEY] = {
    STORAGE_KEY,
    STYLE_ID,
    defaultConfig,
    normalizeConfig,
    sanitizeSelector,
    compileSiteCss,
    buildSafeSelector,
    describeElement,
    applyConfig,
    clear: clearAll,
    startPicker,
    cancelPicker,
    applySavedForCurrentOrigin,
    handleMessage,
    getState() {
      return {
        config: activeConfig,
        picking: Boolean(pickerState),
        hasToast: Boolean(toastState),
      };
    },
  };
})();
