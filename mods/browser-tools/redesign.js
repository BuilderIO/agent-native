(function () {
  "use strict";

  const STORAGE_KEY = "browserTools.redesign.v1";
  const SCRIPT_ID_PREFIX = "an-redesign-";
  const CONTENT_SCRIPT_FILE = "redesign-content.js";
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

  const THEME_OPTIONS = [
    { id: "original", label: "Original" },
    { id: "paper", label: "Paper" },
    { id: "midnight", label: "Midnight" },
    { id: "nordic", label: "Nordic" },
    { id: "forest", label: "Forest" },
    { id: "high-contrast", label: "High contrast" },
  ];

  const ACCENTS = {
    default: null,
    cobalt: { light: "#3653ba", dark: "#8fb4ff" },
    emerald: { light: "#0f766e", dark: "#5eead4" },
    amber: { light: "#b45309", dark: "#fbbf24" },
    rose: { light: "#be123c", dark: "#fda4af" },
    violet: { light: "#6d28d9", dark: "#c4b5fd" },
  };

  const ACCENT_OPTIONS = [
    { id: "default", label: "Default" },
    { id: "cobalt", label: "Cobalt" },
    { id: "emerald", label: "Emerald" },
    { id: "amber", label: "Amber" },
    { id: "rose", label: "Rose" },
    { id: "violet", label: "Violet" },
  ];

  const FONTS = {
    default: "",
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    serif:
      '"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif',
    georgia: 'Georgia, Cambria, "Times New Roman", serif',
    humanist: 'Optima, Candara, "Noto Sans", sans-serif',
    mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  };

  const FONT_OPTIONS = [
    { id: "default", label: "Site font" },
    { id: "sans", label: "Clean Sans" },
    { id: "serif", label: "Editorial Serif" },
    { id: "georgia", label: "Classic Georgia" },
    { id: "humanist", label: "Humanist" },
    { id: "mono", label: "Monospace" },
  ];

  const LINE_HEIGHTS = {
    default: "",
    snug: "1.4",
    relaxed: "1.7",
    airy: "1.95",
  };

  const LINE_HEIGHT_OPTIONS = [
    { id: "default", label: "Default line spacing" },
    { id: "snug", label: "Snug lines" },
    { id: "relaxed", label: "Relaxed lines" },
    { id: "airy", label: "Airy lines" },
  ];

  const READING_WIDTHS = {
    full: "",
    wide: "1040px",
    focus: "760px",
    narrow: "640px",
  };

  const WIDTH_OPTIONS = [
    { id: "full", label: "Full" },
    { id: "wide", label: "Wide" },
    { id: "focus", label: "Focus" },
    { id: "narrow", label: "Narrow" },
  ];

  const DENSITIES = new Set(["default", "compact", "roomy"]);
  const DENSITY_OPTIONS = [
    { id: "default", label: "Default spacing" },
    { id: "compact", label: "Compact" },
    { id: "roomy", label: "Roomy" },
  ];

  const CORNERS = new Set(["default", "soft", "sharp"]);
  const CORNER_OPTIONS = [
    { id: "default", label: "Default corners" },
    { id: "soft", label: "Soft corners" },
    { id: "sharp", label: "Sharp corners" },
  ];

  const RESTYLE_PRESET_OPTIONS = [
    { id: "card", label: "Soft card" },
    { id: "highlight", label: "Highlight" },
    { id: "muted", label: "Subtle" },
    { id: "large", label: "Larger text" },
    { id: "compact", label: "Compact" },
  ];
  const RESTYLE_PRESETS = new Set(
    RESTYLE_PRESET_OPTIONS.map((item) => item.id),
  );

  const TOGGLE_OPTIONS = [
    { key: "hideSidebars", label: "Hide sidebars" },
    { key: "hideSticky", label: "Unstick bars" },
    { key: "hideBanners", label: "Hide banners" },
    { key: "hideComments", label: "Hide comments" },
    { key: "calmMotion", label: "Calm motion" },
    { key: "dimMedia", label: "Dim media" },
    { key: "grayscale", label: "Grayscale" },
  ];

  const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
  const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/;
  const SEGMENT_RE =
    /^(?:[a-z][a-z0-9-]{0,31})?(?:#[A-Za-z_][A-Za-z0-9_-]{0,63}|\.[A-Za-z_][A-Za-z0-9_-]{0,63}|:nth-of-type\([1-9][0-9]{0,3}\))*$/;
  const UNSAFE_CODE_RE =
    /[{};]|<\/?script|javascript:|@import|url\s*\(|expression\s*\(/i;

  function fnv1aHex(input) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i += 1) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function scriptIdForMatchPattern(matchPattern) {
    const slug = String(matchPattern || "")
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32);
    return (
      SCRIPT_ID_PREFIX +
      (slug || "site") +
      "-" +
      fnv1aHex(String(matchPattern || ""))
    );
  }

  function normalizeSite(rawUrl) {
    if (typeof rawUrl !== "string" || !rawUrl.trim()) return null;
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return null;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
      return null;
    if (!parsed.hostname) return null;
    // MV3 match patterns forbid ports; origin keeps port isolation in storage.
    const matchPattern = parsed.protocol + "//" + parsed.hostname + "/*";
    return {
      origin: parsed.origin,
      host: parsed.host,
      hostname: parsed.hostname,
      matchPattern,
      scriptId: scriptIdForMatchPattern(matchPattern),
    };
  }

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

  function configsEqual(a, b) {
    return (
      JSON.stringify(normalizeConfig(a)) === JSON.stringify(normalizeConfig(b))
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

  function parsePlainLanguageCommand(rawInput, currentConfig) {
    const base = normalizeConfig(currentConfig);
    const text = typeof rawInput === "string" ? rawInput.trim() : "";
    if (!text) {
      return {
        changed: false,
        config: base,
        applied: [],
        rejectedReason: "empty",
      };
    }
    if (UNSAFE_CODE_RE.test(text)) {
      return {
        changed: false,
        config: base,
        applied: [],
        rejectedReason: "css-or-code",
      };
    }

    const lower = text.toLowerCase();
    const next = normalizeConfig(base);
    next.enabled = true;
    const applied = [];

    if (
      /\b(reset|restore original|undo all|clear all|original page|default look)\b/.test(
        lower,
      )
    ) {
      const fresh = defaultConfig();
      return {
        changed: !configsEqual(base, fresh),
        config: fresh,
        applied: ["Reset to original"],
        rejectedReason: null,
      };
    }

    let explicitTheme = false;
    if (/\b(high contrast|max contrast|accessible)\b/.test(lower)) {
      next.theme = "high-contrast";
      applied.push("High contrast theme");
      explicitTheme = true;
    } else if (/\b(forest|dark green|pine|sage)\b/.test(lower)) {
      next.theme = "forest";
      applied.push("Forest theme");
      explicitTheme = true;
    } else if (
      /\b(midnight|dark mode|dark theme|night mode|night|dark)\b/.test(lower)
    ) {
      next.theme = "midnight";
      applied.push("Midnight theme");
      explicitTheme = true;
    } else if (
      /\b(warm paper|paper|sepia|parchment|cozy|warm|kindle)\b/.test(lower)
    ) {
      next.theme = "paper";
      applied.push("Paper theme");
      explicitTheme = true;
    } else if (
      /\b(nordic|light mode|light theme|daylight|clean light|crisp light|bright)\b/.test(
        lower,
      )
    ) {
      next.theme = "nordic";
      applied.push("Nordic light theme");
      explicitTheme = true;
    } else if (
      /\b(original colors|default theme|original theme)\b/.test(lower)
    ) {
      next.theme = "original";
      applied.push("Original theme");
      explicitTheme = true;
    }

    if (/\b(reading mode|reader mode|reader)\b/.test(lower)) {
      if (!explicitTheme && next.theme === "original") next.theme = "paper";
      next.font = "serif";
      next.fontScale = Math.max(next.fontScale, 110);
      next.lineHeight = "relaxed";
      next.readingWidth = "focus";
      next.hideSidebars = true;
      next.hideBanners = true;
      next.hideSticky = true;
      applied.push("Reading mode");
    } else if (
      /\b(focus mode|zen mode|distraction free|minimal)\b/.test(lower)
    ) {
      next.readingWidth = "focus";
      next.hideSidebars = true;
      next.hideBanners = true;
      next.hideSticky = true;
      next.calmMotion = true;
      applied.push("Focus mode");
    } else if (/\b(declutter|clean up|remove clutter)\b/.test(lower)) {
      next.hideSidebars = true;
      next.hideBanners = true;
      next.hideSticky = true;
      applied.push("Declutter page");
    }

    if (/\b(default accent|no accent|clear accent)\b/.test(lower)) {
      next.accent = "default";
      applied.push("Default accent");
    } else if (/\b(cobalt|blue accent|blue links)\b/.test(lower)) {
      next.accent = "cobalt";
      applied.push("Cobalt accent");
    } else if (/\b(emerald|teal|green accent)\b/.test(lower)) {
      next.accent = "emerald";
      applied.push("Emerald accent");
    } else if (/\b(amber|gold|orange accent)\b/.test(lower)) {
      next.accent = "amber";
      applied.push("Amber accent");
    } else if (/\b(rose|coral|pink|red accent)\b/.test(lower)) {
      next.accent = "rose";
      applied.push("Rose accent");
    } else if (/\b(violet|purple|indigo)\b/.test(lower)) {
      next.accent = "violet";
      applied.push("Violet accent");
    }

    if (/\b(default font|original font|site font)\b/.test(lower)) {
      next.font = "default";
      applied.push("Site font");
    } else if (
      /\b(sans[- ]?serif|clean sans|modern font|system font|sans)\b/.test(lower)
    ) {
      next.font = "sans";
      applied.push("Clean Sans font");
    } else if (/\b(georgia)\b/.test(lower)) {
      next.font = "georgia";
      applied.push("Classic Georgia font");
    } else if (/\b(serif|editorial|book font)\b/.test(lower)) {
      next.font = "serif";
      applied.push("Editorial Serif font");
    } else if (/\b(humanist)\b/.test(lower)) {
      next.font = "humanist";
      applied.push("Humanist font");
    } else if (/\b(monospace|mono|code font|typewriter)\b/.test(lower)) {
      next.font = "mono";
      applied.push("Monospace font");
    }

    const pctMatch = lower.match(/\b(\d{2,3})\s*%/);
    if (pctMatch) {
      next.fontScale = normalizeFontScale(Number(pctMatch[1]));
      applied.push("Text size " + next.fontScale + "%");
    } else if (/\b(much bigger|huge text|extra large)\b/.test(lower)) {
      next.fontScale = normalizeFontScale(Math.max(next.fontScale + 20, 125));
      applied.push("Text size " + next.fontScale + "%");
    } else if (
      /\b(bigger|larger|increase text|increase font|bigger text|larger font)\b/.test(
        lower,
      )
    ) {
      next.fontScale = normalizeFontScale(
        next.fontScale === 100 ? 115 : next.fontScale + 10,
      );
      applied.push("Text size " + next.fontScale + "%");
    } else if (
      /\b(smaller|decrease text|smaller text|smaller font)\b/.test(lower)
    ) {
      next.fontScale = normalizeFontScale(next.fontScale - 10);
      applied.push("Text size " + next.fontScale + "%");
    } else if (/\b(normal size|default size|normal text)\b/.test(lower)) {
      next.fontScale = 100;
      applied.push("Default text size");
    }

    if (/\b(airy|loose|extra line spacing|more line spacing)\b/.test(lower)) {
      next.lineHeight = "airy";
      applied.push("Airy line spacing");
    } else if (/\b(relaxed|comfortable spacing|breathing room)\b/.test(lower)) {
      next.lineHeight = "relaxed";
      applied.push("Relaxed line spacing");
    } else if (/\b(snug|tighter lines)\b/.test(lower)) {
      next.lineHeight = "snug";
      applied.push("Snug line spacing");
    }

    if (/\b(roomy|spacious|more padding|more spacing)\b/.test(lower)) {
      next.density = "roomy";
      applied.push("Roomy spacing");
    } else if (/\b(compact|dense|tighter)\b/.test(lower)) {
      next.density = "compact";
      applied.push("Compact spacing");
    }

    if (/\b(narrow|narrower|single column)\b/.test(lower)) {
      next.readingWidth = "narrow";
      applied.push("Narrow column");
    } else if (
      /\b(reading width|centered|focus width|medium width)\b/.test(lower)
    ) {
      next.readingWidth = "focus";
      applied.push("Focus width");
    } else if (/\b(full width|wider)\b/.test(lower)) {
      next.readingWidth = "full";
      applied.push("Full width");
    } else if (/\b(wide)\b/.test(lower)) {
      next.readingWidth = "wide";
      applied.push("Wide column");
    }

    if (/\b(rounded|soft corners|softer corners)\b/.test(lower)) {
      next.corners = "soft";
      applied.push("Soft corners");
    } else if (
      /\b(sharp corners|square corners|flat corners|sharp)\b/.test(lower)
    ) {
      next.corners = "sharp";
      applied.push("Sharp corners");
    }

    if (/\b(show|keep|restore)\b[^,.;]*\bsidebars?\b/.test(lower)) {
      next.hideSidebars = false;
      applied.push("Show sidebars");
    } else if (/\b(hide|remove|no)\b[^,.;]*\bsidebars?\b/.test(lower)) {
      next.hideSidebars = true;
      applied.push("Hide sidebars");
    }

    if (/\b(show|keep|restore)\b[^,.;]*\bsticky\b/.test(lower)) {
      next.hideSticky = false;
      applied.push("Keep sticky bars");
    } else if (
      /\bunstick\b|\b(hide|remove|no|stop)\b[^,.;]*\bsticky\b/.test(lower)
    ) {
      next.hideSticky = true;
      applied.push("Unstick bars");
    }

    if (
      /\b(show|keep|restore)\b[^,.;]*\b(banners?|promos?|popups?|ads)\b/.test(
        lower,
      )
    ) {
      next.hideBanners = false;
      applied.push("Show banners");
    } else if (
      /\b(hide|remove|no)\b[^,.;]*\b(banners?|promos?|popups?|ads|cookies?)\b/.test(
        lower,
      )
    ) {
      next.hideBanners = true;
      applied.push("Hide banners");
    }

    if (/\b(show|keep|restore)\b[^,.;]*\bcomments?\b/.test(lower)) {
      next.hideComments = false;
      applied.push("Show comments");
    } else if (/\b(hide|remove|no)\b[^,.;]*\bcomments?\b/.test(lower)) {
      next.hideComments = true;
      applied.push("Hide comments");
    }

    if (/\b(allow motion|enable animations)\b/.test(lower)) {
      next.calmMotion = false;
      applied.push("Allow motion");
    } else if (
      /\b(calm motion|reduce motion|no animations|stop animations|less motion)\b/.test(
        lower,
      )
    ) {
      next.calmMotion = true;
      applied.push("Calm motion");
    }

    if (/\b(bright images|normal images|bright media)\b/.test(lower)) {
      next.dimMedia = false;
      applied.push("Normal media brightness");
    } else if (
      /\b(dim images|dim media|softer images|tone down images)\b/.test(lower)
    ) {
      next.dimMedia = true;
      applied.push("Dim media");
    }

    if (/\b(restore color|full color|disable grayscale)\b/.test(lower)) {
      next.grayscale = false;
      applied.push("Restore color");
    } else if (
      /\b(grayscale|greyscale|black and white|monochrome)\b/.test(lower)
    ) {
      next.grayscale = true;
      applied.push("Grayscale");
    }

    if (applied.length === 0) {
      return {
        changed: false,
        config: base,
        applied: [],
        rejectedReason: "unrecognized",
      };
    }
    return {
      changed: !configsEqual(base, next),
      config: next,
      applied,
      rejectedReason: null,
    };
  }

  async function readStore(browserApi) {
    if (!browserApi || !browserApi.storage || !browserApi.storage.local) {
      return { version: 1, sites: {}, previews: {} };
    }
    const items = await browserApi.storage.local.get(STORAGE_KEY);
    const raw = items && items[STORAGE_KEY];
    const sites =
      raw && raw.sites && typeof raw.sites === "object"
        ? Object.assign({}, raw.sites)
        : {};
    const previews =
      raw && raw.previews && typeof raw.previews === "object"
        ? Object.assign({}, raw.previews)
        : {};
    return { version: 1, sites, previews };
  }

  async function writeStore(browserApi, store) {
    if (!browserApi || !browserApi.storage || !browserApi.storage.local) return;
    await browserApi.storage.local.set({
      [STORAGE_KEY]: {
        version: 1,
        sites: store.sites || {},
        previews: store.previews || {},
      },
    });
  }

  function hasOtherSiteForPattern(
    store,
    matchPattern,
    excludeOrigin,
    requireEnabled,
  ) {
    const sites = (store && store.sites) || {};
    for (const origin of Object.keys(sites)) {
      if (origin === excludeOrigin) continue;
      const entry = sites[origin];
      if (!entry || typeof entry !== "object") continue;
      if (requireEnabled && entry.enabled === false) continue;
      const other = normalizeSite(origin);
      if (other && other.matchPattern === matchPattern) return true;
    }
    return false;
  }

  async function sendToTab(browserApi, tabId, payload) {
    const send = async () => {
      if (
        !browserApi.tabs ||
        typeof browserApi.tabs.sendMessage !== "function"
      ) {
        throw new Error("Messaging is unavailable for this tab.");
      }
      return browserApi.tabs.sendMessage(tabId, payload);
    };
    try {
      const response = await send();
      if (response && response.ok) return response;
    } catch {
      // Content script is not injected on this tab yet; inject locally via activeTab below.
    }
    if (browserApi.tabs && typeof browserApi.tabs.get === "function") {
      const liveTab = await browserApi.tabs.get(tabId);
      const liveSite =
        liveTab && !liveTab.incognito ? normalizeSite(liveTab.url) : null;
      if (
        !liveSite ||
        (payload && payload.origin && liveSite.origin !== payload.origin)
      ) {
        throw new Error(
          "The tab navigated to a different page. Reopen Site reading styles on the new page.",
        );
      }
    }
    if (
      !browserApi.scripting ||
      typeof browserApi.scripting.executeScript !== "function"
    ) {
      throw new Error("Scripting is unavailable in this browser.");
    }
    await browserApi.scripting.executeScript({
      target: { tabId },
      files: [CONTENT_SCRIPT_FILE],
    });
    return send();
  }

  async function syncRegisteredScript(browserApi, site, shouldRegister) {
    const scripting = browserApi && browserApi.scripting;
    if (!scripting) {
      if (shouldRegister)
        throw new Error("Content script registration is unavailable.");
      return;
    }
    let existing = [];
    if (typeof scripting.getRegisteredContentScripts === "function") {
      try {
        existing =
          (await scripting.getRegisteredContentScripts({
            ids: [site.scriptId],
          })) || [];
      } catch {
        existing = [];
      }
    }
    const isRegistered = existing.some(
      (item) => item && item.id === site.scriptId,
    );
    if (shouldRegister) {
      const spec = {
        id: site.scriptId,
        matches: [site.matchPattern],
        js: [CONTENT_SCRIPT_FILE],
        runAt: "document_start",
        persistAcrossSessions: true,
        allFrames: false,
      };
      if (isRegistered) {
        if (typeof scripting.updateContentScripts === "function") {
          await scripting.updateContentScripts([spec]);
        } else {
          await scripting.unregisterContentScripts({ ids: [site.scriptId] });
          await scripting.registerContentScripts([spec]);
        }
      } else {
        await scripting.registerContentScripts([spec]);
      }
      return;
    }
    if (
      isRegistered &&
      typeof scripting.unregisterContentScripts === "function"
    ) {
      await scripting.unregisterContentScripts({ ids: [site.scriptId] });
    }
  }

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function presetLabel(presetId) {
    const found = RESTYLE_PRESET_OPTIONS.find((item) => item.id === presetId);
    return found ? found.label : "Soft card";
  }

  async function redesign(api) {
    const { browser, root, done, fail, tab } = api;
    const reportDone = typeof done === "function" ? done : () => {};
    const reportFail = typeof fail === "function" ? fail : () => {};

    const site = tab && !tab.incognito ? normalizeSite(tab.url) : null;
    if (!tab || typeof tab.id !== "number" || !site) {
      root.replaceChildren(
        el(
          "p",
          "Open a regular web page to change its reading style.",
          "muted",
        ),
      );
      return;
    }

    const panel = el("div", "", "stack");
    root.replaceChildren(panel);

    let store = await readStore(browser);
    let hasSitePermission = false;
    if (
      browser &&
      browser.permissions &&
      typeof browser.permissions.contains === "function"
    ) {
      try {
        hasSitePermission = Boolean(
          await browser.permissions.contains({ origins: [site.matchPattern] }),
        );
      } catch {
        hasSitePermission = false;
      }
    }
    if (!panel.isConnected) return;

    let savedConfig = store.sites[site.origin]
      ? normalizeConfig(store.sites[site.origin])
      : null;
    const previewEntry = store.previews[site.origin];
    const hasMatchingPreview = Boolean(
      previewEntry && previewEntry.tabId === tab.id && previewEntry.config,
    );
    let workingConfig = hasMatchingPreview
      ? normalizeConfig(previewEntry.config)
      : savedConfig
        ? normalizeConfig(savedConfig)
        : defaultConfig();
    let selectedRestylePreset = "card";
    let pickingMode = null;
    function hasUnsavedChanges() {
      if (savedConfig) return !configsEqual(workingConfig, savedConfig);
      return !isDefaultConfig(workingConfig);
    }

    async function persistPreviewState(config) {
      store = await readStore(browser);
      const baseline = savedConfig || defaultConfig();
      if (configsEqual(config, baseline)) {
        delete store.previews[site.origin];
      } else {
        store.previews[site.origin] = {
          tabId: tab.id,
          config: normalizeConfig(config),
          updatedAt: Date.now(),
        };
      }
      await writeStore(browser, store);
    }

    async function applyLiveConfig(nextRaw, statusMessage = "") {
      const next = normalizeConfig(nextRaw);
      workingConfig = next;
      syncUi();
      await persistPreviewState(next);
      if (!next.enabled || isDefaultConfig(next)) {
        await sendToTab(browser, tab.id, {
          origin: site.origin,
          type: "an-redesign:clear",
        });
      } else {
        await sendToTab(browser, tab.id, {
          origin: site.origin,
          type: "an-redesign:apply",
          config: next,
        });
      }
      reportDone(statusMessage);
    }

    function runAction(fn) {
      return Promise.resolve().then(fn).catch(reportFail);
    }

    const siteRow = el("div", "", "row site");
    const stateCaption = el("small");
    stateCaption.setAttribute("role", "status");
    const host = el("h2", site.host);
    host.title = site.host;
    siteRow.append(host, stateCaption);

    const scaleRow = el("label", "Text size", "row setting");
    const scaleLabel = el("output");
    const scaleInput = el("input");
    scaleInput.type = "range";
    scaleInput.min = "85";
    scaleInput.max = "140";
    scaleInput.step = "5";
    scaleInput.setAttribute("aria-label", "Text size");
    scaleInput.addEventListener("input", () => {
      scaleLabel.textContent = scaleInput.value + "%";
    });
    scaleInput.addEventListener("change", () =>
      change("fontScale", scaleInput.value),
    );
    scaleRow.append(scaleInput, scaleLabel);

    function change(key, value) {
      return runAction(() =>
        applyLiveConfig({ ...workingConfig, enabled: true, [key]: value }),
      );
    }

    const fields = new Map();
    function setting(key, label, options) {
      const row = el("label", label, "row setting");
      const select = el("select");
      select.setAttribute("aria-label", label);
      for (const option of options) {
        const opt = el("option", option.label);
        opt.value = option.id;
        select.append(opt);
      }
      select.addEventListener("change", () => change(key, select.value));
      fields.set(key, select);
      row.append(select);
      return row;
    }

    const contrastRow = setting("theme", "Contrast", THEME_OPTIONS);
    const more = el("details");
    const layout = el("div", "", "stack");
    const accentRow = setting("accent", "Accent", ACCENT_OPTIONS);
    const custom = el("option", "Custom");
    fields.get("accent").append(custom);
    const color = el("input");
    color.type = "color";
    color.setAttribute("aria-label", "Custom accent color");
    color.addEventListener("change", () => change("accent", color.value));
    accentRow.append(color);
    layout.append(
      setting("font", "Font", FONT_OPTIONS),
      setting("readingWidth", "Width", WIDTH_OPTIONS),
      setting("lineHeight", "Line spacing", LINE_HEIGHT_OPTIONS),
      setting("density", "Spacing", DENSITY_OPTIONS),
      setting("corners", "Corners", CORNER_OPTIONS),
      accentRow,
    );
    const toggles = el("div", "", "toggles");
    for (const { key, label } of TOGGLE_OPTIONS) {
      const row = el("label", "", "row");
      const input = el("input");
      input.type = "checkbox";
      input.addEventListener("change", () => change(key, input.checked));
      fields.set(key, input);
      row.append(input, label);
      toggles.append(row);
    }

    // Element picker section
    const elementsSection = el("div", "", "stack");
    elementsSection.style.gap = "6px";
    const elementsHeading = el("h3", "Page elements");
    const pickerRow = el("div", "", "row");
    pickerRow.style.flexWrap = "wrap";
    pickerRow.style.gap = "6px";

    const pickHideBtn = el("button", "Pick to hide");
    pickHideBtn.type = "button";
    pickHideBtn.addEventListener("click", () =>
      runAction(async () => {
        await sendToTab(browser, tab.id, {
          type: "an-redesign:start-pick",
          mode: "hide",
          preset: selectedRestylePreset,
          origin: site.origin,
          tabId: tab.id,
          baseConfig: workingConfig,
        });
        pickingMode = "hide";
        syncUi();
        reportDone("Click any element on the page to hide it (Esc to cancel).");
      }),
    );

    const pickRestyleBtn = el("button", "Pick to restyle");
    pickRestyleBtn.type = "button";
    pickRestyleBtn.addEventListener("click", () =>
      runAction(async () => {
        await sendToTab(browser, tab.id, {
          type: "an-redesign:start-pick",
          mode: "restyle",
          preset: selectedRestylePreset,
          origin: site.origin,
          tabId: tab.id,
          baseConfig: workingConfig,
        });
        pickingMode = "restyle";
        syncUi();
        reportDone(
          "Click any element on the page to apply " +
            presetLabel(selectedRestylePreset).toLowerCase() +
            " (Esc to cancel).",
        );
      }),
    );

    const restylePresetSelect = el("select");
    restylePresetSelect.setAttribute("aria-label", "Restyle treatment");
    for (const option of RESTYLE_PRESET_OPTIONS) {
      const opt = el("option", option.label);
      opt.value = option.id;
      restylePresetSelect.append(opt);
    }
    restylePresetSelect.value = selectedRestylePreset;
    restylePresetSelect.addEventListener("change", () => {
      selectedRestylePreset = RESTYLE_PRESETS.has(restylePresetSelect.value)
        ? restylePresetSelect.value
        : "card";
    });

    const cancelPickBtn = el("button", "Cancel picking");
    cancelPickBtn.type = "button";
    cancelPickBtn.hidden = true;
    cancelPickBtn.addEventListener("click", () =>
      runAction(async () => {
        pickingMode = null;
        await sendToTab(browser, tab.id, {
          origin: site.origin,
          type: "an-redesign:cancel-pick",
        });
        syncUi();
        reportDone("Element picker cancelled.");
      }),
    );

    pickerRow.append(
      pickHideBtn,
      pickRestyleBtn,
      restylePresetSelect,
      cancelPickBtn,
    );
    const elementsList = el("div", "", "list");
    elementsList.hidden = true;
    elementsSection.append(elementsHeading, pickerRow, elementsList);

    more.append(
      el("summary", "More options"),
      layout,
      toggles,
      elementsSection,
    );

    const actions = el("div", "", "row actions");
    const saveBtn = el("button", "Save for site", "primary");
    saveBtn.addEventListener("click", () =>
      runAction(async () => {
        if (isDefaultConfig(workingConfig)) {
          reportDone("Make a visual change before saving for this site.");
          return;
        }
        // Request single-site permission before any await to preserve Firefox user-gesture context.
        if (!hasSitePermission) {
          if (
            !browser.permissions ||
            typeof browser.permissions.request !== "function"
          ) {
            throw new Error(
              "Site permissions API is unavailable in this browser.",
            );
          }
          const granted = await browser.permissions.request({
            origins: [site.matchPattern],
          });
          if (!granted) {
            reportDone("Allow access to this site to save changes.");
            return;
          }
          hasSitePermission = true;
        }
        const saved = normalizeConfig(
          Object.assign({}, workingConfig, { enabled: true }),
        );
        store = await readStore(browser);
        store.sites[site.origin] = Object.assign({}, saved, {
          updatedAt: Date.now(),
        });
        delete store.previews[site.origin];
        await writeStore(browser, store);
        await syncRegisteredScript(browser, site, true);
        savedConfig = saved;
        workingConfig = normalizeConfig(saved);
        await sendToTab(browser, tab.id, {
          origin: site.origin,
          type: "an-redesign:apply",
          config: saved,
        });
        syncUi();
        reportDone("");
      }),
    );

    const pauseBtn = el("button", "Pause");
    pauseBtn.type = "button";
    pauseBtn.hidden = true;
    pauseBtn.addEventListener("click", () =>
      runAction(async () => {
        if (!savedConfig) return;
        const nextEnabled = !savedConfig.enabled;
        if (nextEnabled && !hasSitePermission) {
          const granted = await browser.permissions.request({
            origins: [site.matchPattern],
          });
          if (!granted) {
            reportDone("Allow access to this site to resume.");
            return;
          }
          hasSitePermission = true;
        }
        const updatedSaved = normalizeConfig(
          Object.assign({}, savedConfig, { enabled: nextEnabled }),
        );
        store = await readStore(browser);
        store.sites[site.origin] = Object.assign({}, updatedSaved, {
          updatedAt: Date.now(),
        });
        delete store.previews[site.origin];
        await writeStore(browser, store);
        savedConfig = updatedSaved;
        workingConfig = normalizeConfig(updatedSaved);
        const keepScript =
          nextEnabled ||
          hasOtherSiteForPattern(store, site.matchPattern, site.origin, true);
        await syncRegisteredScript(browser, site, keepScript);
        if (nextEnabled) {
          await sendToTab(browser, tab.id, {
            origin: site.origin,
            type: "an-redesign:apply",
            config: workingConfig,
          });
        } else {
          await sendToTab(browser, tab.id, {
            origin: site.origin,
            type: "an-redesign:clear",
          });
        }
        syncUi();
        reportDone("");
      }),
    );

    const resetBtn = el("button", "Reset", "quiet");
    resetBtn.type = "button";
    resetBtn.hidden = true;
    resetBtn.addEventListener("click", () =>
      runAction(async () => {
        store = await readStore(browser);
        const hadSavedStyle = Boolean(store.sites[site.origin]);
        delete store.sites[site.origin];
        delete store.previews[site.origin];
        await writeStore(browser, store);
        savedConfig = null;
        workingConfig = defaultConfig();
        pickingMode = null;

        const otherEnabled = hasOtherSiteForPattern(
          store,
          site.matchPattern,
          site.origin,
          true,
        );
        if (!otherEnabled) {
          await syncRegisteredScript(browser, site, false);
        }
        const otherSaved = hasOtherSiteForPattern(
          store,
          site.matchPattern,
          site.origin,
          false,
        );
        if (
          hadSavedStyle &&
          !otherSaved &&
          hasSitePermission &&
          browser.permissions &&
          typeof browser.permissions.remove === "function"
        ) {
          try {
            await browser.permissions.remove({ origins: [site.matchPattern] });
            hasSitePermission = false;
          } catch {
            // Keep state consistent even if browser rejects optional permission removal.
          }
        }
        await sendToTab(browser, tab.id, {
          origin: site.origin,
          type: "an-redesign:clear",
        });
        syncUi();
        reportDone("");
      }),
    );

    actions.append(resetBtn, pauseBtn, saveBtn);
    panel.append(siteRow, scaleRow, contrastRow, more, actions);

    function renderElementsList() {
      const items = workingConfig.elements;
      elementsHeading.textContent =
        items.length > 0
          ? "Page elements (" + items.length + ")"
          : "Page elements";
      elementsList.hidden = items.length === 0;
      elementsList.replaceChildren();
      for (const item of items) {
        const row = el("div", "", "row");
        row.style.justifyContent = "space-between";
        row.style.padding = "4px 2px";

        const meta = el("div", "", "stack");
        meta.style.gap = "1px";
        meta.style.flex = "1";
        meta.append(
          el("span", item.label),
          el(
            "small",
            item.action === "hide" ? "Hidden" : presetLabel(item.preset),
            "muted",
          ),
        );

        const modeBtn = el(
          "button",
          item.action === "hide" ? "Restyle" : "Hide",
        );
        modeBtn.type = "button";
        modeBtn.style.padding = "4px 8px";
        modeBtn.addEventListener("click", () =>
          runAction(async () => {
            const nextAction = item.action === "hide" ? "restyle" : "hide";
            const nextElements = workingConfig.elements.map((entry) =>
              entry.selector === item.selector
                ? Object.assign({}, entry, {
                    action: nextAction,
                    preset:
                      nextAction === "restyle"
                        ? selectedRestylePreset
                        : entry.preset,
                  })
                : entry,
            );
            const next = Object.assign({}, workingConfig, {
              enabled: true,
              elements: nextElements,
            });
            await applyLiveConfig(
              next,
              (nextAction === "hide" ? "Hidden " : "Restyled ") +
                item.label +
                ".",
            );
          }),
        );

        const removeBtn = el("button", "Remove");
        removeBtn.type = "button";
        removeBtn.style.padding = "4px 8px";
        removeBtn.addEventListener("click", () =>
          runAction(async () => {
            const nextElements = workingConfig.elements.filter(
              (entry) => entry.selector !== item.selector,
            );
            const next = Object.assign({}, workingConfig, {
              elements: nextElements,
            });
            await applyLiveConfig(next, "Restored " + item.label + ".");
          }),
        );

        row.append(meta, modeBtn, removeBtn);
        elementsList.append(row);
      }
    }

    function syncUi() {
      const dirty = hasUnsavedChanges();
      const isDefault = isDefaultConfig(workingConfig);

      const needsPermission = savedConfig && !hasSitePermission;
      stateCaption.textContent = dirty
        ? "Unsaved"
        : !savedConfig
          ? "Default"
          : needsPermission
            ? "Access needed"
            : savedConfig.enabled
              ? "Saved"
              : "Paused";
      scaleLabel.textContent = workingConfig.fontScale + "%";
      scaleInput.value = String(workingConfig.fontScale);
      scaleInput.setAttribute("aria-valuetext", scaleLabel.textContent);
      custom.hidden = !HEX_COLOR_RE.test(workingConfig.accent);
      custom.value = workingConfig.accent;
      if (!custom.hidden) color.value = custom.value;
      for (const [key, field] of fields) {
        if (field.type === "checkbox") field.checked = workingConfig[key];
        else field.value = workingConfig[key];
      }
      pickHideBtn.setAttribute(
        "aria-selected",
        pickingMode === "hide" ? "true" : "false",
      );
      pickRestyleBtn.setAttribute(
        "aria-selected",
        pickingMode === "restyle" ? "true" : "false",
      );
      cancelPickBtn.hidden = !pickingMode;

      renderElementsList();

      resetBtn.hidden = !savedConfig && isDefault;
      saveBtn.hidden = !!savedConfig && !dirty && !needsPermission;
      saveBtn.disabled = isDefault;
      saveBtn.textContent = needsPermission
        ? "Allow access and save"
        : "Save for site";
      pauseBtn.hidden = !saveBtn.hidden;
      pauseBtn.textContent = savedConfig?.enabled ? "Pause" : "Resume";
    }

    syncUi();

    if (
      browser &&
      browser.storage &&
      browser.storage.onChanged &&
      typeof browser.storage.onChanged.addListener === "function"
    ) {
      const onStorageChanged = (changes, areaName) => {
        if (!panel.isConnected) {
          if (typeof browser.storage.onChanged.removeListener === "function") {
            browser.storage.onChanged.removeListener(onStorageChanged);
          }
          return;
        }
        if (areaName && areaName !== "local") return;
        const change = changes && changes[STORAGE_KEY];
        if (!change || !change.newValue) return;
        const nextStore = change.newValue;
        const nextSaved =
          nextStore.sites && nextStore.sites[site.origin]
            ? normalizeConfig(nextStore.sites[site.origin])
            : null;
        const nextPreview =
          nextStore.previews && nextStore.previews[site.origin];
        savedConfig = nextSaved;
        if (nextPreview && nextPreview.tabId === tab.id && nextPreview.config) {
          const nextWorking = normalizeConfig(nextPreview.config);
          if (
            JSON.stringify(nextWorking.elements) !==
            JSON.stringify(workingConfig.elements)
          ) {
            pickingMode = null;
          }
          workingConfig = nextWorking;
        } else if (nextSaved) {
          workingConfig = normalizeConfig(nextSaved);
        } else {
          workingConfig = defaultConfig();
        }
        syncUi();
      };
      browser.storage.onChanged.addListener(onStorageChanged);
    }
  }

  redesign.STORAGE_KEY = STORAGE_KEY;
  redesign.SCRIPT_ID_PREFIX = SCRIPT_ID_PREFIX;
  redesign.CONTENT_SCRIPT_FILE = CONTENT_SCRIPT_FILE;
  redesign.THEMES = THEMES;
  redesign.ACCENTS = ACCENTS;
  redesign.FONTS = FONTS;
  redesign.RESTYLE_PRESETS = RESTYLE_PRESET_OPTIONS;
  redesign.normalizeSite = normalizeSite;
  redesign.scriptIdForMatchPattern = scriptIdForMatchPattern;
  redesign.defaultConfig = defaultConfig;
  redesign.normalizeConfig = normalizeConfig;
  redesign.isDefaultConfig = isDefaultConfig;
  redesign.configsEqual = configsEqual;
  redesign.sanitizeSelector = sanitizeSelector;
  redesign.compileSiteCss = compileSiteCss;
  redesign.parsePlainLanguageCommand = parsePlainLanguageCommand;

  if (!globalThis.browserTools || typeof globalThis.browserTools !== "object") {
    globalThis.browserTools = Object.create(null);
  }
  globalThis.browserTools.redesign = redesign;
})();
