import { allFrameSizePresets } from "./frame-size-presets.js";
import {
  MAX_SANE_FRAME_ASPECT_RATIO,
  MAX_SANE_FRAME_DIMENSION_PX,
} from "./responsive-frame-layout.js";

export interface CanvasDimensions {
  width: number;
  height: number;
}

const DIMENSION_PAIR =
  /(?<![\d.,])(-?(?:\d{1,3}(?:,\d{3})+|\d+))\s*(px|pixels?)?\s*(?:x|×|by)\s*(-?(?:\d{1,3}(?:,\d{3})+|\d+))\s*(px|pixels?)?(?!\w)/gi;
const DIMENSION_CONTEXT_BEFORE =
  /\b(?:exact(?:ly)?|fixed[- ]size|dimensions?|size|canvas|artboard|frame|screen|pixels?)\s*(?:(?:to|at)\s*)?(?:[:=]\s*)?$/i;
const DIMENSION_CONTEXT_AFTER =
  /^\s*(?:canvas|artboard|frame|screen|(?:exact(?:ly)?\s+)?(?:dimensions?|size))\b/i;
// A size leading the requested deliverable also applies to custom formats
// (like a departures board). Anchor to avoid capturing nested asset sizes.
const SIZED_DELIVERABLE_PREFIX =
  /^\s*(?:create|design|make|draw|build|generate|render|produce)\s+(?:(?:an?|one|single|editable|fixed|fixed-size)\s+)*$/i;
const FORMAT_CONTEXT_BEFORE =
  /\b(?:ad|advertisement|banner|leaderboard|rectangle|skyscraper|billboard|cover|favicon|logo|avatar|social\s+post|post|story|email\s+header|email|newsletter|print|flyer|poster|screenshot)(?:\s+(?:at|for|of|in|with|size|dimensions?))?\s*[:,;]?\s*$/i;
const FORMAT_CONTEXT_AFTER =
  /^\s*(?:(?:for|as|in)\s+(?:an?\s+)?)?(?:(?:linkedin|meta|facebook|instagram|twitter|x|youtube|google)\s+)?(?:(?:single[\s-]?image|feed|social(?:\s+media)?)\s+)?(?:ads?|advertisements?|banner|leaderboard|rectangle|skyscraper|billboard|cover|favicon|logo|avatar|post|story|thumbnail|email\s+header|email|newsletter|print|flyer|poster|screenshot)\b/i;
const OUTPUT_FORMAT_CONTEXT_BEFORE_AT =
  /\b(?:ads?|advertisements?|banners?|leaderboards?|rectangles?|skyscrapers?|billboards?|covers?|social\s+posts?|posts?|stories|thumbnails?|email\s+headers?|flyers?|posters?|screenshots?|promo(?:tional)?\s+(?:graphics?|images?|posts?))\b[\s\S]{0,32}\bat\s*$/i;
const LAYOUT_COUNT_CONTEXT_AFTER =
  /^\s*(?:(?:card\s+)?(?:grid|matrix|layout)|columns?|rows?)\b/i;
const ASPECT_RATIO_CONTEXT_AFTER = /^\s*(?:aspect\s+ratio|ratio)\b/i;
const ASPECT_RATIO_CONTEXT_BEFORE =
  /\b(?:aspect\s+)?ratio\b(?:\s+(?:of|is|to))?\s*[:=]?\s*$/i;
const OUTPUT_LAYOUT_AT_SIZE_CONTEXT_BEFORE =
  /\b(?:card\s+)?(?:grid|matrix|layout)\s+at\s*$/i;
const IMAGE_OUTPUT_CONTEXT_BEFORE =
  /\bimage\s+(?:(?:at|of)\s*|with\s+(?:exact(?:ly)?\s+)?(?:dimensions?|size)\s*)?$/i;
const OUTPUT_CONTEXT_BEFORE_SEPARATOR =
  /\b(?:screens?|canvas|artboard|frame)\s*[:,;]\s*$/i;
const EXPLICIT_CANVAS_DIMENSION_CONTEXT_BEFORE =
  /\b(?:exact(?:ly)?\s+)?(?:canvas|artboard|frame|screen)\s+(?:(?:with|at)\s+)?(?:exact(?:ly)?\s+)?(?:dimensions?|size)(?:\s+(?:of|is|at|to))?\s*(?:[:=]\s*)?$/i;
const ASSET_CONTEXT_AFTER =
  /^\s*(?:[a-z-]+\s+){0,3}(?:image|asset|icon|logo|favicon|avatar|illustration)\b/i;
const PIXEL_ASSET_CONTEXT_AFTER =
  /^\s*(?:image|asset|icon|logo|favicon|avatar|illustration)\b/i;
const SCREEN_CONTAINER_CONTEXT = "(?:screen|canvas|artboard|frame)";
const PAGE_CONTAINER_CONTEXT =
  "(?:(?:responsive\\s+)?(?:landing\\s+)?page|web\\s+app|website|web\\s+site|dashboard)";
const OUTPUT_CONTAINER_CONTEXT =
  "(?:screen|canvas|artboard|frame|(?:responsive\\s+)?(?:landing\\s+)?page|web\\s+app|website|web\\s+site|dashboard|ad|advertisement|banner|leaderboard|rectangle|skyscraper|billboard|cover|social\\s+post|post|story|email\\s+header|email|newsletter|print|flyer|poster|screenshot)";
const NESTED_OUTPUT_ASSET_AFTER =
  /^\s*(?:[a-z-]+\s+){0,3}(?:image|asset|icon|logo|favicon|avatar|illustration|ad|advertisement|banner|leaderboard|rectangle|skyscraper|billboard)\b/i;
const NESTED_OUTPUT_RELATIONSHIP_BEFORE = new RegExp(
  `\\b${OUTPUT_CONTAINER_CONTEXT}\\b[\\s\\S]{0,48}(?:\\b(?:with|including|containing|inside|featuring|using|for)\\s+(?:an?|the)?\\s*(?:[a-z-]+\\s+){0,3}|\\b(?:that|which)\\s+(?:includes|contains|features|has)\\s+(?:an?|the)?\\s*(?:[a-z-]+\\s+){0,3}|\\band\\s+(?:include|add|insert|place|put|use)\\s+(?:an?|the)?\\s*(?:[a-z-]+\\s+){0,3}|[.!?:;,]\\s*(?:add|insert|place|put|include|use)\\s+(?:an?|the)?\\s*(?:[a-z-]+\\s+){0,3})$`,
  "i",
);
const NESTED_PAGE_RELATIONSHIP_BEFORE = new RegExp(
  `\\b${PAGE_CONTAINER_CONTEXT}\\b[\\s\\S]{0,96}(?:\\b(?:with|including|containing|inside|featuring|using|for|and)\\s+(?:an?|the)?\\s*(?:[a-z-]+\\s+){0,3}|\\b(?:that|which)\\s+(?:includes|contains|features|has)\\s+(?:an?|the)?\\s*(?:[a-z-]+\\s+){0,3}|[.!?:;,]\\s*(?:add|insert|place|put|include|use)\\s+(?:an?|the)?\\s*(?:[a-z-]+\\s+){0,3})$`,
  "i",
);
const NESTED_SCREEN_SIBLING_RELATIONSHIP_BEFORE = new RegExp(
  `\\b${SCREEN_CONTAINER_CONTEXT}\\b[\\s\\S]{0,96}\\b(?:image|asset|icon|logo|favicon|avatar|illustration|ad|advertisement|banner|leaderboard|rectangle|skyscraper|billboard)\\b[\\s\\S]{0,24}\\band\\s+(?:an?|the)?\\s*$`,
  "i",
);
const NESTED_ASSET_FOR_OUTPUT_AFTER = new RegExp(
  `\\b(?:image|asset|icon|logo|favicon|avatar|illustration|ad|advertisement|banner|leaderboard|rectangle|skyscraper|billboard)\\b[\\s\\S]{0,32}\\bfor\\s+(?:an?\\s+)?${OUTPUT_CONTAINER_CONTEXT}\\s*(?:\\b(?:at|with|of|size|dimensions?)\\b\\s*)?$`,
  "i",
);
const NESTED_OUTPUT_ASSET_CONTEXT_BEFORE = new RegExp(
  `\\b${OUTPUT_CONTAINER_CONTEXT}\\b[\\s\\S]{0,48}(?:\\b(?:with|including|containing|inside|featuring|using|for)\\s+(?:an?|the)?\\s*(?:[a-z-]+\\s+){0,3}|\\b(?:that|which)\\s+(?:includes|contains|features|has)\\s+(?:an?|the)?\\s*(?:[a-z-]+\\s+){0,3}|\\band\\s+(?:include|add|insert|place|put|use)\\s+(?:an?|the)?\\s*(?:[a-z-]+\\s+){0,3}|[.!?:;,]\\s*(?:add|insert|place|put|include|use)\\s+(?:an?|the)?\\s*(?:[a-z-]+\\s+){0,3})(?:[a-z-]+\\s+){0,3}(?:image|asset|icon|logo|favicon|avatar|illustration|ad|advertisement|banner|leaderboard|rectangle|skyscraper|billboard)\\s+(?:(?:(?:with|of)\\s+)?(?:exact(?:ly)?\\s+)?(?:dimensions?|size)(?:\\s+(?:of|is|at|to|exact(?:ly)?)){0,2}|at|of|exact(?:ly)?)?\\s*$`,
  "i",
);
const NON_PIXEL_UNIT_CONTEXT_AFTER =
  /^\s*(?:(?:mm|millimeters?|cm|centimeters?|inch(?:es)?|ft|feet|pt|points?|pc|picas?|em|rem)\b|in\b(?=\s*(?:[.;,!?)]|$))|["″'′])/i;
interface CanvasDimensionCandidate {
  rawWidth: string;
  rawHeight: string;
  width: number;
  height: number;
}

export type CanvasIntent =
  | { kind: "responsive" }
  | {
      kind: "fixed";
      source:
        | "explicit-dimensions"
        | "multiple-dimensions"
        | "preset"
        | "fixed-output";
      preset?: string;
      dimensions?: CanvasDimensions;
    };

export class InvalidCanvasDimensionsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidCanvasDimensionsError";
  }
}

export type CanvasDeviceVariant = "desktop" | "tablet" | "mobile";

function isNegatedDeviceMention(prompt: string, index: number): boolean {
  const precedingText = prompt.slice(Math.max(0, index - 48), index);
  return /\b(?:no|without|exclud(?:e|ed|ing)|avoid|skip|not|never|don't|do not)(?:\s+(?:include|use|make|create|add))?\s+(?:(?:the|a|an|any)\s+)?(?:(?:desktop|mobile|tablet)\s*(?:[,/&]|\b(?:and|or)\b)\s*)*$/i.test(
    precedingText,
  );
}

export function requestedCanvasDeviceVariants(
  prompt?: string,
): CanvasDeviceVariant[] {
  if (!prompt) return [];

  const requested = new Set<CanvasDeviceVariant>();
  const deviceGroup =
    /\b(?:desktop|mobile|tablet)(?:\s*(?:[,/&]|\band\b)\s*(?:desktop|mobile|tablet))+\b/gi;
  const namedVariant =
    /\b(desktop|mobile|tablet)\s+(?:versions?|variants?|layouts?|breakpoints?)\b/gi;

  for (const match of prompt.matchAll(deviceGroup)) {
    for (const deviceMatch of match[0].matchAll(
      /\b(desktop|mobile|tablet)\b/gi,
    )) {
      const index = match.index! + deviceMatch.index!;
      if (!isNegatedDeviceMention(prompt, index)) {
        requested.add(deviceMatch[1]!.toLowerCase() as CanvasDeviceVariant);
      }
    }
  }
  for (const match of prompt.matchAll(namedVariant)) {
    if (!isNegatedDeviceMention(prompt, match.index!)) {
      requested.add(match[1]!.toLowerCase() as CanvasDeviceVariant);
    }
  }

  return (["desktop", "tablet", "mobile"] as const).filter((device) =>
    requested.has(device),
  );
}

class MultipleCanvasDimensionsError extends Error {}

interface CanvasPresetAlias {
  preset: string;
  pattern: RegExp;
}

const CANVAS_PRESET_ALIASES: CanvasPresetAlias[] = [
  {
    preset: "LinkedIn Cover",
    pattern: /\blinkedin\s+cover\b/i,
  },
  {
    preset: "LinkedIn Single Image Ad",
    pattern:
      /\blinkedin\b[\s\S]{0,48}\b(?:single[\s-]?image\s+)?(?:ads?|advert(?:isement)?s?|anzeige|annonce|publicit[ée]|an[uú]ncio|publicidade)\b|\b(?:ads?|advert(?:isement)?s?|anzeige|annonce|publicit[ée]|an[uú]ncio|publicidade)\b[\s\S]{0,48}\blinkedin\b/i,
  },
  {
    preset: "Meta Feed Landscape Ad",
    pattern:
      /^(?=[\s\S]*\b(?:meta|facebook)\b)(?=[\s\S]*\b(?:feed|ads?)\b)(?=[\s\S]*\b(?:landscape|horizontal|wide)\b)[\s\S]*$/i,
  },
  {
    preset: "Meta Feed Square Ad",
    pattern: /\b(?:meta|facebook)\b[\s\S]{0,32}\b(?:feed|ads?)\b/i,
  },
  {
    preset: "Instagram Story",
    pattern:
      /\binstagram\b[\s\S]{0,24}\bstor(?:y|ies)\b|\bstor(?:y|ies)\b[\s\S]{0,24}\binstagram\b/i,
  },
  {
    preset: "Instagram Post",
    pattern:
      /\bsquare\s+instagram\s+posts?\b|\binstagram\b[\s\S]{0,24}\bsquare\b[\s\S]{0,12}\bposts?\b|\binstagram\b[\s\S]{0,24}\bposts?\s+in\s+(?:a\s+)?square(?:\s+format)?\b/i,
  },
  {
    preset: "Instagram Portrait Post",
    pattern:
      /\binstagram\b[\s\S]{0,24}\b(?:feed\s+)?posts?\b|\b(?:feed\s+)?posts?\b[\s\S]{0,24}\binstagram\b/i,
  },
  {
    preset: "Open Graph Image",
    pattern: /\b(?:open\s+graph|og)\s+(?:preview\s+)?image\b|\bog\s+image\b/i,
  },
  {
    preset: "YouTube Thumbnail",
    pattern:
      /\byou\s*tube\b[\s\S]{0,24}\bthumbnail\b|\bthumbnail\b[\s\S]{0,24}\byou\s*tube\b/i,
  },
  {
    preset: "X Promo Graphic",
    pattern:
      /\b(?:twitter|x)\s*[/|]\s*x?\b[\s\S]{0,32}\bpromo(?:tional)?\s+(?:graphic|image|post)\b|\b(?:twitter|x)\b[\s\S]{0,32}\bpromo(?:tional)?\s+(?:graphic|image|post)\b/i,
  },
  {
    preset: "Mobile Leaderboard",
    pattern: /\bmobile\s+leaderboard\b/i,
  },
  {
    preset: "Leaderboard",
    pattern: /\bdisplay\s+leaderboard\b|\bleaderboard\s+(?:ads?|banners?)\b/i,
  },
  {
    preset: "Medium Rectangle",
    pattern: /\bmedium\s+rectangle\b|\bdisplay\s+ads?\b/i,
  },
  {
    preset: "Email Header",
    pattern: /\b(?:email|newsletter)\s+headers?\b/i,
  },
];

const OUTPUT_VERB =
  /\b(?:create|make|design|generate|build|produce|draft|render|draw|prepare|compose|crea(?:r)?|diseñ(?:a|ar)|disegna(?:re)?|erstelle|erstellen|gestalte(?:n)?|crée(?:z|r)?|concevoir|produire|dessiner|faire)\b/i;
const OUTPUT_RELATION_BOUNDARY =
  /\b(?:for|with|using|including|featuring|showing|based\s+on|inspired\s+by|announcing|promoting|about|on|that|which)\b/i;
// Matched against the head noun alone, so "Facebook ads reporting screen" stays
// a screen: modifiers before a product-surface head never pick a fixed format.
const PRODUCT_SURFACE_HEAD =
  /^(?:pages?|screens?|views?|reports?|dashboards?|trackers?|analytics|lists?|leaderboards?|managers?|editors?|builders?|makers?|generators?|creators?|tools?|apps?|applications?|forms?|components?|librar(?:y|ies)|galler(?:y|ies)|schedulers?|portals?|platforms?|sites?|websites?|interfaces?|uis?|ux|panels?|crms?|workspaces?|prototypes?|inbox(?:es)?|tables?|calendars?|feeds?|planners?|consoles?|flows?|settings)$/i;
const GENERIC_ARTWORK_HEAD =
  /^(?:|graphics?|images?|creatives?|visuals?|assets?|artwork|art|designs?|mockups?|posts?|stor(?:y|ies)|banners?|ads?|thumbnails?|cards?|covers?|headers?|promos?|directions?|options?|variations?|variants?|versions?|concepts?|ideas?|layouts?|drafts?|sets?|series|batch(?:es)?)$/i;
const NOUN_PHRASE_POSTMODIFIER = /,|\s(?:in|of|at|to|from|by|as|into|like)\s/i;
const FIXED_ARTWORK_OUTPUT =
  /\b(?:ads?|advertisements?|banners?|display\s+leaderboards?|skyscrapers?|billboards?|anzeige(?:n)?|annonce(?:s)?|publicit[ée]|an[uú]ncio(?:s)?|publicidade|social(?:\s+media)?\s+(?:posts?|stor(?:y|ies))|instagram\s+(?:posts?|stor(?:y|ies))|email\s+headers?|newsletter\s+(?:headers?|graphics?)|flyers?|posters?|brochures?|infographics?|cover\s+art|favicons?|logos?|avatars?|thumbnails?|promo(?:tional)?\s+(?:graphics?|images?|posts?)|open\s+graph\s+(?:preview\s+)?images?|og\s+images?)\b/i;

function requestedOutput(prompt: string): { phrase: string; head: string } {
  const verb = OUTPUT_VERB.exec(prompt);
  const remainder = verb ? prompt.slice(verb.index + verb[0].length) : prompt;
  const sentence = remainder.split(/[.!?;\n]/, 1)[0] ?? remainder;
  const relation = OUTPUT_RELATION_BOUNDARY.exec(sentence);
  const phrase = sentence.slice(0, relation?.index ?? sentence.length).trim();
  const nounPhrase = phrase.split(NOUN_PHRASE_POSTMODIFIER, 1)[0] ?? phrase;
  const head = /([\p{L}\d]+)[^\p{L}\d]*$/u.exec(nounPhrase)?.[1] ?? "";
  if (relation && /^(?:for|on)$/i.test(relation[0])) {
    const platform = sentence
      .slice(relation.index + relation[0].length)
      .match(
        /^\s+(?:(?:an?|the)\s+)?(linkedin|meta|facebook|instagram|twitter|x|youtube|google)\b/i,
      );
    if (platform) return { phrase: `${phrase} ${platform[1]}`, head };
  }
  return { phrase, head };
}

function presetDimensions(name: string): CanvasDimensions | undefined {
  const preset = allFrameSizePresets().find(
    (candidate) => candidate.name === name,
  );
  return preset ? { width: preset.width, height: preset.height } : undefined;
}

export function resolveCanvasIntent(prompt?: string): CanvasIntent {
  const value = prompt?.trim();
  if (!value) return { kind: "responsive" };

  let exactDimensions: CanvasDimensions | undefined;
  try {
    exactDimensions = explicitCanvasDimensionsFromPrompt(value);
  } catch (error) {
    if (error instanceof MultipleCanvasDimensionsError) {
      return { kind: "fixed", source: "multiple-dimensions" };
    }
    throw error;
  }
  if (exactDimensions) {
    return {
      kind: "fixed",
      source: "explicit-dimensions",
      dimensions: exactDimensions,
    };
  }

  const { phrase: output, head } = requestedOutput(value);
  const explicitDisplayLeaderboard =
    head.toLowerCase() === "leaderboard" &&
    /\b(?:display|mobile)\s+leaderboard\b/i.test(output);
  if (PRODUCT_SURFACE_HEAD.test(head) && !explicitDisplayLeaderboard) {
    return { kind: "responsive" };
  }

  const outputAlias = CANVAS_PRESET_ALIASES.find((alias) =>
    alias.pattern.test(output),
  );
  if (outputAlias) {
    const alias = outputAlias;
    const dimensions = presetDimensions(alias.preset);
    if (dimensions) {
      return {
        kind: "fixed",
        source: "preset",
        preset: alias.preset,
        dimensions,
      };
    }
  }

  if (FIXED_ARTWORK_OUTPUT.test(output)) {
    return { kind: "fixed", source: "fixed-output" };
  }

  // A platform named elsewhere in the prompt only picks the format when the
  // requested output is itself generic artwork ("a graphic for our LinkedIn
  // campaign"), never for a named product noun ("a sales leaderboard for our
  // Facebook ads team").
  const contextualAlias = GENERIC_ARTWORK_HEAD.test(head)
    ? CANVAS_PRESET_ALIASES.find((alias) => alias.pattern.test(value))
    : undefined;
  if (contextualAlias) {
    const dimensions = presetDimensions(contextualAlias.preset);
    if (dimensions) {
      return {
        kind: "fixed",
        source: "preset",
        preset: contextualAlias.preset,
        dimensions,
      };
    }
  }

  return { kind: "responsive" };
}

export function assertSingleCanvasOutput(intent: CanvasIntent): void {
  if (intent.kind === "fixed" && intent.source === "multiple-dimensions") {
    throw new Error(
      "Use one exact canvas size per Design action call, with each prompt scoped to one screen.",
    );
  }
}

export function explicitCanvasDimensionsFromPrompt(
  prompt?: string,
): CanvasDimensions | undefined {
  if (!prompt) return undefined;

  const matches = Array.from(prompt.matchAll(DIMENSION_PAIR));
  const explicitDimensionsByKey = new Map<string, CanvasDimensionCandidate>();
  const formatDimensionsByKey = new Map<string, CanvasDimensionCandidate>();
  const imageDimensionsByKey = new Map<string, CanvasDimensionCandidate>();
  const outputDimensionsByKey = new Map<string, CanvasDimensionCandidate>();

  for (let index = 0; index < matches.length; index += 1) {
    const match = matches[index]!;
    const rawWidth = match[1] ?? "";
    const rawHeight = match[3] ?? "";
    const width = Number(rawWidth.replace(/,/g, ""));
    const height = Number(rawHeight.replace(/,/g, ""));

    const start = match.index ?? 0;
    const end = start + match[0].length;
    const previousEnd =
      index > 0
        ? (matches[index - 1]!.index ?? 0) + matches[index - 1]![0].length
        : 0;
    const nextStart = matches[index + 1]?.index ?? prompt.length;
    const prefixParts = prompt
      .slice(Math.max(previousEnd, start - 48), start)
      .split(/[,;.!?\n]/);
    const prefix = prefixParts[prefixParts.length - 1];
    const nearbyPrefix = prompt.slice(Math.max(0, start - 96), start);
    const suffix = prompt
      .slice(end, Math.min(nextStart, end + 48))
      .split(/[,;.!?\n]/)[0];
    if (
      LAYOUT_COUNT_CONTEXT_AFTER.test(suffix ?? "") ||
      ASPECT_RATIO_CONTEXT_BEFORE.test(prefix ?? "") ||
      ASPECT_RATIO_CONTEXT_AFTER.test(suffix ?? "") ||
      NON_PIXEL_UNIT_CONTEXT_AFTER.test(suffix ?? "")
    ) {
      continue;
    }
    const hasDimensionContext =
      DIMENSION_CONTEXT_BEFORE.test(prefix ?? "") ||
      DIMENSION_CONTEXT_AFTER.test(suffix ?? "") ||
      OUTPUT_LAYOUT_AT_SIZE_CONTEXT_BEFORE.test(prefix ?? "") ||
      OUTPUT_CONTEXT_BEFORE_SEPARATOR.test(nearbyPrefix);
    const hasPixelImageContext =
      Boolean(match[2] || match[4]) &&
      PIXEL_ASSET_CONTEXT_AFTER.test(suffix ?? "");
    const hasFormatContext =
      (width >= 100 &&
        height >= 100 &&
        start <= 96 &&
        SIZED_DELIVERABLE_PREFIX.test(nearbyPrefix)) ||
      FORMAT_CONTEXT_BEFORE.test(prefix ?? "") ||
      FORMAT_CONTEXT_BEFORE.test(nearbyPrefix) ||
      FORMAT_CONTEXT_AFTER.test(suffix ?? "") ||
      OUTPUT_FORMAT_CONTEXT_BEFORE_AT.test(nearbyPrefix);
    const hasNestedAssetContext =
      NESTED_OUTPUT_ASSET_CONTEXT_BEFORE.test(nearbyPrefix) ||
      NESTED_ASSET_FOR_OUTPUT_AFTER.test(suffix ?? "") ||
      ((NESTED_OUTPUT_RELATIONSHIP_BEFORE.test(nearbyPrefix) ||
        NESTED_PAGE_RELATIONSHIP_BEFORE.test(nearbyPrefix) ||
        NESTED_SCREEN_SIBLING_RELATIONSHIP_BEFORE.test(nearbyPrefix)) &&
        NESTED_OUTPUT_ASSET_AFTER.test(suffix ?? "") &&
        !EXPLICIT_CANVAS_DIMENSION_CONTEXT_BEFORE.test(prefix ?? ""));
    const hasImageOutputContext =
      IMAGE_OUTPUT_CONTEXT_BEFORE.test(prefix ?? "") ||
      (ASSET_CONTEXT_AFTER.test(suffix ?? "") && width >= 100 && height >= 100);

    if (hasNestedAssetContext) continue;
    if (
      !hasDimensionContext &&
      !hasImageOutputContext &&
      !hasPixelImageContext &&
      !hasFormatContext
    ) {
      continue;
    }

    const hasPixelUnit = Boolean(match[2] || match[4]);
    const hasDirectDimensionContext =
      DIMENSION_CONTEXT_BEFORE.test(prefix ?? "") ||
      DIMENSION_CONTEXT_AFTER.test(suffix ?? "") ||
      EXPLICIT_CANVAS_DIMENSION_CONTEXT_BEFORE.test(prefix ?? "");
    if (
      !hasPixelUnit &&
      !hasDirectDimensionContext &&
      width < 100 &&
      height < 100
    ) {
      continue;
    }

    const candidate = { rawWidth, rawHeight, width, height };
    const target = hasDimensionContext
      ? explicitDimensionsByKey
      : hasFormatContext && !hasImageOutputContext
        ? formatDimensionsByKey
        : imageDimensionsByKey;
    const key = `${width}x${height}`;
    target.set(key, candidate);
    outputDimensionsByKey.set(key, candidate);
  }

  const dimensionsByKey =
    explicitDimensionsByKey.size > 0
      ? explicitDimensionsByKey
      : formatDimensionsByKey.size > 0
        ? formatDimensionsByKey
        : imageDimensionsByKey;
  for (const candidate of outputDimensionsByKey.values()) {
    const { rawWidth, rawHeight, width, height } = candidate;
    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width > MAX_SANE_FRAME_DIMENSION_PX ||
      height > MAX_SANE_FRAME_DIMENSION_PX
    ) {
      throw new InvalidCanvasDimensionsError(
        `Exact canvas dimensions ${rawWidth}×${rawHeight} exceed the Design editor limit of ${MAX_SANE_FRAME_DIMENSION_PX} px per dimension. Choose smaller exact dimensions.`,
      );
    }
    if (width <= 0 || height <= 0) {
      throw new InvalidCanvasDimensionsError(
        `Exact canvas dimensions ${rawWidth}×${rawHeight} must be greater than zero. Choose positive exact dimensions.`,
      );
    }
    const aspectRatio = Math.max(width / height, height / width);
    if (aspectRatio > MAX_SANE_FRAME_ASPECT_RATIO) {
      throw new InvalidCanvasDimensionsError(
        `Exact canvas dimensions ${rawWidth}×${rawHeight} exceed the Design editor limit of ${MAX_SANE_FRAME_ASPECT_RATIO}:1. Choose supported exact dimensions.`,
      );
    }
  }
  if (outputDimensionsByKey.size > 1) {
    const requested = [...outputDimensionsByKey.values()]
      .map(({ width, height }) => `${width}×${height}`)
      .join(", ");
    throw new MultipleCanvasDimensionsError(
      `Found multiple exact canvas sizes (${requested}). Use one exact canvas size per Design action call, with each prompt scoped to one screen.`,
    );
  }

  const selected = dimensionsByKey.values().next().value;
  return selected
    ? { width: selected.width, height: selected.height }
    : undefined;
}

export type GenerationViewport = "mobile" | "tablet" | "desktop";

export const DEFAULT_GENERATION_VIEWPORT: GenerationViewport = "desktop";

/** The frame a generated screen gets for each device it is built for. */
export const GENERATION_VIEWPORT_SIZES: Record<
  GenerationViewport,
  { width: number; height: number }
> = {
  mobile: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1440, height: 900 },
};

const DEVICE_WIDTH_ORDER: readonly GenerationViewport[] = [
  "desktop",
  "tablet",
  "mobile",
];

/** The device whose frame a generated screen is saved at. */
export function widestGenerationDevice(
  devices: readonly GenerationViewport[],
): GenerationViewport {
  return (
    DEVICE_WIDTH_ORDER.find((device) => devices.includes(device)) ??
    DEFAULT_GENERATION_VIEWPORT
  );
}

export function devicesForPrimaryViewport(
  primaryViewport: GenerationViewport,
): GenerationViewport[] {
  return primaryViewport === "mobile"
    ? ["mobile"]
    : [primaryViewport, "mobile"];
}

/** Space `generate-design` leaves to the right of existing frames. */
export const GENERATED_FRAME_GAP = 96;
