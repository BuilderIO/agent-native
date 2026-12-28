import { buildCodeLayerProjection } from "@shared/code-layer";

import { hashString } from "./board-surface-html";
import {
  boardPointToScreenLocalPoint,
  screenLocalRectToBoardGeometry,
} from "./coordinate-transforms";
import {
  geometryContainsGeometry,
  geometryContainsPoint,
} from "./frame-geometry";
import type {
  CrossScreenDropAxis,
  CrossScreenDropPlacement,
  FrameGeometry,
  FrameGeometryById,
  Point,
  ScreenProjectionNodeIdentity,
  ScreenFile,
} from "./types";

export interface PrimitiveDropTarget {
  nodeId: string;
  screenId: string;
  boardRect: FrameGeometry;
  targetIdentity?: ScreenProjectionNodeIdentity;
  placement?: CrossScreenDropPlacement;
  guidePlacement?: "before" | "after";
  axis?: CrossScreenDropAxis;
  anchorNodeId?: string;
}

export interface ParsedScreenPrimitive {
  nodeId: string;
  screenId: string;
  projectionIdentity?: ScreenProjectionNodeIdentity;
  parentNodeId?: string;
  parentProjectionNodeId?: string;
  projectionAncestorNodeIds?: string[];
  localLeft: number;
  localTop: number;
  localWidth: number;
  localHeight: number;
  isContainer: boolean;
  autoLayoutAxis?: CrossScreenDropAxis;
  autoLayoutFlexDirection?: string;
  autoLayoutDirection?: "ltr" | "rtl";
  autoLayoutOrderKnown?: boolean;
  autoLayoutWrapped?: boolean;
  autoLayoutGrid?: boolean;
  zIndex?: number;
  stackingContextZIndices?: number[];
  stackingContextOrders?: number[];
}

function primitiveMatchesNodeId(
  primitive: ParsedScreenPrimitive,
  nodeId: string,
): boolean {
  return (
    primitive.nodeId === nodeId ||
    primitive.projectionIdentity?.nodeId === nodeId
  );
}

function isPrimitiveAncestor(
  ancestor: ParsedScreenPrimitive,
  descendant: ParsedScreenPrimitive,
  primitives: ParsedScreenPrimitive[],
): boolean {
  if (descendant.projectionAncestorNodeIds) {
    return ancestor.projectionIdentity
      ? descendant.projectionAncestorNodeIds.includes(
          ancestor.projectionIdentity.nodeId,
        )
      : false;
  }
  let parentId = descendant.parentProjectionNodeId ?? descendant.parentNodeId;
  const seen = new Set<string>();
  while (parentId && !seen.has(parentId)) {
    const currentParentId = parentId;
    seen.add(currentParentId);
    if (primitiveMatchesNodeId(ancestor, currentParentId)) return true;
    const parents = primitives.filter((primitive) =>
      primitiveMatchesNodeId(primitive, currentParentId),
    );
    if (parents.length !== 1) return false;
    const parent = parents[0];
    parentId = parent.parentProjectionNodeId ?? parent.parentNodeId;
  }
  return false;
}

function createsAuthoredStackingContext(
  style: CSSStyleDeclaration,
  parentDisplay: string,
): boolean {
  const value = (property: string) =>
    style.getPropertyValue(property).trim().toLowerCase();
  const position = value("position") || "static";
  const zIndex = Number.parseInt(value("z-index"), 10);
  const zIndexApplies =
    position !== "static" ||
    /^(?:flex|inline-flex|grid|inline-grid)$/.test(parentDisplay);

  if (
    position === "fixed" ||
    position === "sticky" ||
    (Number.isFinite(zIndex) && zIndexApplies)
  ) {
    return true;
  }
  const opacity = Number.parseFloat(value("opacity"));
  if (Number.isFinite(opacity) && opacity < 1) return true;
  if (
    [
      "transform",
      "scale",
      "rotate",
      "translate",
      "filter",
      "backdrop-filter",
      "perspective",
      "clip-path",
      "mask",
      "mask-image",
    ].some((property) => {
      const propertyValue = value(property);
      return propertyValue !== "" && propertyValue !== "none";
    })
  ) {
    return true;
  }
  if (value("mix-blend-mode") && value("mix-blend-mode") !== "normal") {
    return true;
  }
  if (value("isolation") === "isolate") return true;
  if (/\b(?:layout|paint|strict|content)\b/.test(value("contain"))) {
    return true;
  }
  if (/^(?:size|inline-size)$/.test(value("container-type"))) return true;
  return /\b(?:opacity|transform|filter|perspective|clip-path|mask)\b/.test(
    value("will-change"),
  );
}

function compareStackingContexts(
  left: ParsedScreenPrimitive,
  right: ParsedScreenPrimitive,
): number {
  const leftContexts = left.stackingContextZIndices ?? [];
  const rightContexts = right.stackingContextZIndices ?? [];
  const leftOrders = left.stackingContextOrders ?? [];
  const rightOrders = right.stackingContextOrders ?? [];
  for (
    let index = 0;
    index < Math.min(leftContexts.length, rightContexts.length);
    index += 1
  ) {
    if (
      leftOrders[index] !== undefined &&
      rightOrders[index] !== undefined &&
      leftOrders[index] !== rightOrders[index]
    ) {
      if (leftContexts[index] === rightContexts[index]) return 0;
      return (leftContexts[index] ?? 0) - (rightContexts[index] ?? 0);
    }
    if (leftContexts[index] !== rightContexts[index]) {
      return (leftContexts[index] ?? 0) - (rightContexts[index] ?? 0);
    }
  }
  return (left.zIndex ?? 0) - (right.zIndex ?? 0);
}

function computeAutoLayoutAxis(style: {
  display: string;
  flexDirection: string;
  flexWrap: string;
  gridTemplateColumns: string;
  gridAutoFlow: string;
}): CrossScreenDropAxis | undefined {
  if (style.display === "flex" || style.display === "inline-flex") {
    const direction = style.flexDirection.trim().toLowerCase() || "row";
    if (direction === "row" || direction === "row-reverse") return "x";
    if (direction === "column" || direction === "column-reverse") return "y";
    return undefined;
  }
  if (style.display === "grid" || style.display === "inline-grid") {
    if (
      /repeat\(\s*(?:auto-fit|auto-fill)\s*,/i.test(style.gridTemplateColumns)
    ) {
      return undefined;
    }
    if (/^column(?:-dense)?\b/i.test(style.gridAutoFlow)) return "y";
    const columns = gridTrackCount(style.gridTemplateColumns);
    return columns > 1 ? "x" : "y";
  }
  return undefined;
}

interface DestinationViewport {
  width?: number;
  height?: number;
}

const destinationViewportByDocument = new WeakMap<
  Document,
  DestinationViewport
>();

function destinationViewportForScreen(screen: ScreenFile): DestinationViewport {
  const width = screen.activeBreakpointWidth ?? screen.width;
  return {
    ...(width !== undefined && Number.isFinite(width) && width > 0
      ? { width }
      : {}),
    ...(screen.height !== undefined &&
    Number.isFinite(screen.height) &&
    screen.height > 0
      ? { height: screen.height }
      : {}),
  };
}

function destinationViewportKey(screen: ScreenFile): string {
  return [
    screen.activeBreakpointWidth ?? "",
    screen.width ?? "",
    screen.height ?? "",
  ].join(":");
}

function destinationMediaQueryMatches(
  condition: string,
  viewport: DestinationViewport | undefined,
): boolean | null {
  const alternatives = condition.split(",");
  let hasUnknownAlternative = false;
  for (const alternative of alternatives) {
    let matches = true;
    let unknown = false;
    for (const rawTerm of alternative.split(/\s+and\s+/i)) {
      const term = rawTerm.trim();
      if (!term || /^(?:all|screen)$/i.test(term)) continue;
      if (/^print$/i.test(term)) {
        matches = false;
        break;
      }
      const dimension = term.match(
        /^\(?\s*(?:(min|max)-)?(width|height)\s*:\s*([+-]?(?:(?:\d+(?:\.\d*)?|\.\d+)px|0(?:\.0+)?))\s*\)?$/i,
      );
      if (!dimension?.[2] || !dimension[3]) {
        unknown = true;
        continue;
      }
      const actual =
        viewport?.[dimension[2].toLowerCase() as "width" | "height"];
      if (actual === undefined || !Number.isFinite(actual)) {
        unknown = true;
        continue;
      }
      const threshold = Number.parseFloat(dimension[3]);
      const comparison = dimension[1]?.toLowerCase();
      const termMatches =
        comparison === "min"
          ? actual >= threshold
          : comparison === "max"
            ? actual <= threshold
            : Math.abs(actual - threshold) < 0.5;
      if (!termMatches) {
        matches = false;
        break;
      }
    }
    if (matches && !unknown) return true;
    if (matches && unknown) hasUnknownAlternative = true;
  }
  return hasUnknownAlternative ? null : false;
}

function flexDirectionIsSupported(value: string) {
  return ["", "row", "row-reverse", "column", "column-reverse"].includes(
    value.trim().toLowerCase(),
  );
}

function hasUnresolvedInlineFlexFlow(element: Element) {
  const style = (element as HTMLElement).style;
  const shorthand = style.flexFlow.trim().toLowerCase();
  if (!shorthand) return false;
  if (
    /\b(?:var|env|attr)\s*\(|\b(?:initial|inherit|unset|revert(?:-layer)?)\b/.test(
      shorthand,
    )
  ) {
    return true;
  }
  return (
    !flexDirectionIsSupported(style.flexDirection) ||
    !["", "nowrap", "wrap", "wrap-reverse"].includes(
      style.flexWrap.trim().toLowerCase(),
    )
  );
}

function hasMatchingStylesheetValue(
  doc: Document,
  element: Element,
  property: string,
  ignoreContainerQueries = false,
  valuePredicate?: (value: string) => boolean,
): boolean {
  const inlineStyle = (element as HTMLElement).style;
  const aliases: Record<string, string[]> = {
    "align-items": ["place-items"],
    "align-self": ["place-self"],
    "border-bottom-width": [
      "border-bottom",
      "border-width",
      "border",
      "border-block",
      "border-block-end",
    ],
    "border-left-width": [
      "border-left",
      "border-width",
      "border",
      "border-inline",
      "border-inline-start",
      "border-inline-end",
    ],
    "border-right-width": [
      "border-right",
      "border-width",
      "border",
      "border-inline",
      "border-inline-start",
      "border-inline-end",
    ],
    "border-top-width": [
      "border-top",
      "border-width",
      "border",
      "border-block",
      "border-block-start",
    ],
    height: ["block-size"],
    width: ["inline-size"],
    "column-gap": ["gap"],
    "container-name": ["container"],
    "container-type": ["container"],
    "flex-basis": ["flex"],
    "flex-direction": ["flex-flow"],
    "flex-grow": ["flex"],
    "flex-shrink": ["flex"],
    "flex-wrap": ["flex-flow"],
    "justify-content": ["place-content"],
    "margin-block-end": ["margin-block"],
    "margin-block-start": ["margin-block"],
    "margin-bottom": ["margin"],
    "margin-inline-end": ["margin-inline"],
    "margin-inline-start": ["margin-inline"],
    "margin-left": [
      "margin",
      "margin-inline",
      "margin-inline-start",
      "margin-inline-end",
    ],
    "margin-right": [
      "margin",
      "margin-inline",
      "margin-inline-start",
      "margin-inline-end",
    ],
    "margin-top": ["margin"],
    "padding-bottom": [
      "padding",
      "padding-block",
      "padding-block-end",
      "padding-block-start",
    ],
    "padding-left": [
      "padding",
      "padding-inline",
      "padding-inline-start",
      "padding-inline-end",
    ],
    "padding-right": [
      "padding",
      "padding-inline",
      "padding-inline-start",
      "padding-inline-end",
    ],
    "padding-top": [
      "padding",
      "padding-block",
      "padding-block-end",
      "padding-block-start",
    ],
    "row-gap": ["gap"],
  };
  const declarationNames = [property, ...(aliases[property] ?? [])];
  const inlineDeclarations = declarationNames.filter((name) =>
    inlineStyle.getPropertyValue(name).trim(),
  );
  const hasInlineValue = inlineDeclarations.length > 0;
  const hasInlineImportant = inlineDeclarations.some(
    (name) => inlineStyle.getPropertyPriority(name) === "important",
  );
  const view =
    doc.defaultView ?? (typeof window === "undefined" ? undefined : window);

  type CssConditionResult =
    | { kind: "known"; matches: boolean }
    | { kind: "unknown" };
  type ImportedDataCssResult =
    | { kind: "external" | "not-css" | "unreadable" }
    | { kind: "css"; text: string };

  const conditionMatches = (
    kind: "media" | "supports",
    condition: string,
  ): CssConditionResult => {
    if (!condition.trim()) return { kind: "known", matches: true };
    if (kind === "media") {
      if (
        /\b(?:(?:min|max)-)?(?:width|height|aspect-ratio|orientation|resolution)|device-(?:width|height|aspect-ratio|resolution)|viewport-segment-(?:width|height)\b/i.test(
          condition,
        )
      ) {
        const matches = destinationMediaQueryMatches(
          condition,
          destinationViewportByDocument.get(doc),
        );
        return matches === null
          ? { kind: "unknown" }
          : { kind: "known", matches };
      }
      const matchMedia = view?.matchMedia;
      if (typeof matchMedia !== "function") return { kind: "unknown" };
      try {
        return {
          kind: "known",
          matches: matchMedia.call(view, condition).matches,
        };
      } catch {
        return { kind: "unknown" };
      }
    }
    const declaration = condition.match(/^\(\s*([\w-]+)\s*:\s*([^()]+)\)$/);
    if (declaration?.[1] && declaration[2]) {
      const probe = doc.createElement("div").style;
      probe.setProperty(declaration[1], declaration[2].trim());
      if (!probe.getPropertyValue(declaration[1])) {
        return { kind: "known", matches: false };
      }
    }
    const supports = view?.CSS?.supports;
    if (typeof supports === "function") {
      try {
        return { kind: "known", matches: supports.call(view?.CSS, condition) };
      } catch {
        return { kind: "unknown" };
      }
    }
    if (!declaration?.[1] || !declaration[2]) return { kind: "unknown" };
    const probe = doc.createElement("div").style;
    probe.setProperty(declaration[1], declaration[2].trim());
    return {
      kind: "known",
      matches: probe.getPropertyValue(declaration[1]) !== "",
    };
  };

  const importedDataCss = (href: string): ImportedDataCssResult => {
    const comma = href.indexOf(",");
    if (!/^data:/i.test(href)) return { kind: "external" };
    if (comma < 0) return { kind: "unreadable" };
    const metadata = href.slice(5, comma);
    if (!/^text\/css(?:;|$)/i.test(metadata)) return { kind: "not-css" };
    const data = href.slice(comma + 1);
    try {
      if (/(?:^|;)base64(?:;|$)/i.test(metadata)) {
        const decode = view?.atob ?? globalThis.atob;
        return typeof decode === "function"
          ? { kind: "css", text: decode(data) }
          : { kind: "unreadable" };
      }
      return { kind: "css", text: decodeURIComponent(data) };
    } catch {
      return { kind: "unreadable" };
    }
  };

  const containerConditionMatches = (condition: string): CssConditionResult => {
    const query = condition
      .trim()
      .match(
        /^(?:(?<name>[\w-]+)\s+)?\(\s*(?<feature>(?:min|max)-)?(?<axis>width|height)\s*:\s*(?<value>[+-]?(?:(?:\d+(?:\.\d*)?|\.\d+)px|0(?:\.0+)?))\s*\)$/i,
      );
    if (!query?.groups?.axis || !query.groups.value) return { kind: "unknown" };

    const axis: AuthoredSizeAxis =
      query.groups.axis.toLowerCase() === "width" ? "x" : "y";
    const feature = query.groups.feature?.toLowerCase() ?? "";
    const threshold = parseAuthoredLength(query.groups.value, 0);
    if (threshold === null) return { kind: "unknown" };
    const queryName = query.groups.name?.toLowerCase();

    let current = element.parentElement;
    while (current) {
      const queryContainer: Element = current;
      if (
        hasMatchingStylesheetValue(doc, current, "container-type", true) ||
        hasMatchingStylesheetValue(doc, current, "container-name", true)
      ) {
        return { kind: "unknown" };
      }

      const style = (current as HTMLElement).style;
      const names = style.containerName
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter((name) => name && name !== "none");
      const type = style.containerType.trim().toLowerCase();
      const nameMatches = !queryName || names.includes(queryName);
      const supportsAxis =
        type === "size" ||
        (axis === "x" && type.includes("inline-size")) ||
        (axis === "y" && type.includes("block-size"));
      if (nameMatches && supportsAxis) {
        const sizeProperty = axis === "x" ? "width" : "height";
        const sizeValue = style.getPropertyValue(sizeProperty).trim();
        const inlineDecorationProperties =
          axis === "x"
            ? [
                "padding-left",
                "padding-right",
                "border-left-width",
                "border-right-width",
              ]
            : [
                "padding-top",
                "padding-bottom",
                "border-top-width",
                "border-bottom-width",
              ];
        const axisProperties =
          axis === "x"
            ? [
                "box-sizing",
                "padding-left",
                "padding-right",
                "border-left-width",
                "border-right-width",
              ]
            : [
                "box-sizing",
                "padding-top",
                "padding-bottom",
                "border-top-width",
                "border-bottom-width",
              ];
        const stylesheetSizingProperties = [
          sizeProperty,
          axis === "x" ? "min-width" : "min-height",
          axis === "x" ? "max-width" : "max-height",
          "flex",
          "flex-basis",
          "flex-grow",
          "flex-shrink",
          ...axisProperties,
        ];
        const queryContainerParent = current.parentElement;
        const parentDisplay = queryContainerParent
          ? (queryContainerParent as HTMLElement).style.display.trim()
          : "";
        const isFlexOrGridDisplay = (value: string) =>
          /^(?:inline-)?(?:flex|grid)$/.test(value.toLowerCase());
        const isFlexOrGridItem =
          !!queryContainerParent &&
          (isFlexOrGridDisplay(parentDisplay) ||
            hasMatchingStylesheetValue(
              doc,
              queryContainerParent,
              "display",
              true,
              isFlexOrGridDisplay,
            ));
        const hasUnsupportedWritingMode = (() => {
          let writingElement: Element | null = queryContainer;
          while (writingElement) {
            const writingMode = (
              writingElement as HTMLElement
            ).style.writingMode
              .trim()
              .toLowerCase();
            if (writingMode && writingMode !== "horizontal-tb") return true;
            if (
              hasMatchingStylesheetValue(
                doc,
                writingElement,
                "writing-mode",
                true,
                (value) => value.toLowerCase() !== "horizontal-tb",
              )
            ) {
              return true;
            }
            writingElement = writingElement.parentElement;
          }
          return false;
        })();
        if (
          !sizeValue ||
          !isKnownPixelLength(sizeValue) ||
          parseAuthoredLength(sizeValue, 0) === null ||
          style.getPropertyValue(axis === "x" ? "min-width" : "min-height") ||
          style.getPropertyValue(axis === "x" ? "max-width" : "max-height") ||
          inlineDecorationProperties.some(
            (property) => !isKnownPixelLength(style.getPropertyValue(property)),
          ) ||
          isFlexOrGridItem ||
          hasUnsupportedWritingMode ||
          stylesheetSizingProperties.some((property) =>
            hasMatchingStylesheetValue(doc, queryContainer, property, true),
          )
        ) {
          return { kind: "unknown" };
        }
        const size = parentContentSize(
          current,
          axis,
          createAuthoredLayoutCache(),
          new Set(),
        );
        if (!Number.isFinite(size)) return { kind: "unknown" };
        const matches =
          feature === "min-"
            ? size >= threshold
            : feature === "max-"
              ? size <= threshold
              : Math.abs(size - threshold) < 0.5;
        return { kind: "known", matches };
      }
      current = current.parentElement;
    }

    return { kind: "known", matches: false };
  };

  const matchesDataCss = (cssText: string): boolean => {
    const styleElement = doc.createElement("style");
    styleElement.textContent = cssText;
    (doc.head ?? doc.documentElement).append(styleElement);
    try {
      const rules = (styleElement as HTMLStyleElement).sheet?.cssRules;
      return rules ? matchesRule(rules) : !hasInlineImportant;
    } catch {
      return !hasInlineImportant;
    } finally {
      styleElement.remove();
    }
  };

  const matchesRule = (rules: CSSRuleList): boolean => {
    for (const rule of Array.from(rules)) {
      const ruleText = rule.cssText.trimStart();
      if (/^@import\b/i.test(ruleText)) {
        const importRule = rule as CSSImportRule;
        const mediaMatches = conditionMatches(
          "media",
          importRule.media?.mediaText ?? "",
        );
        if (mediaMatches.kind === "known" && !mediaMatches.matches) continue;
        const dataCss = importedDataCss(importRule.href);
        if (dataCss.kind === "css") {
          if (matchesDataCss(dataCss.text)) return true;
          continue;
        }
        if (dataCss.kind === "not-css") continue;
        if (dataCss.kind === "unreadable") {
          if (!hasInlineImportant) return true;
          continue;
        }
        const importedSheet = importRule.styleSheet;
        if (importedSheet) {
          try {
            if (matchesRule(importedSheet.cssRules)) return true;
            continue;
          } catch {
            if (!hasInlineImportant) return true;
            continue;
          }
        }
        if (!hasInlineImportant) return true;
        continue;
      }
      if (/^@media\b/i.test(ruleText)) {
        const condition = conditionMatches(
          "media",
          (rule as CSSMediaRule).conditionText,
        );
        if (condition.kind === "known" && !condition.matches) continue;
      } else if (/^@supports\b/i.test(ruleText)) {
        const condition = conditionMatches(
          "supports",
          (rule as CSSSupportsRule).conditionText,
        );
        if (condition.kind === "known" && !condition.matches) continue;
      } else if (/^@container\b/i.test(ruleText)) {
        if (ignoreContainerQueries) continue;
        const condition = containerConditionMatches(
          (rule as CSSGroupingRule & { conditionText?: string })
            .conditionText ??
            ruleText.replace(/^@container\s*/i, "").split("{")[0] ??
            "",
        );
        if (condition.kind === "known" && !condition.matches) continue;
      }
      const styleRule = rule as CSSStyleRule;
      const matchingDeclarations = declarationNames
        .map((name) => ({
          value: styleRule.style?.getPropertyValue(name),
          priority: styleRule.style?.getPropertyPriority(name),
        }))
        .filter(
          ({ value }) =>
            value && (!valuePredicate || valuePredicate(value.trim())),
        );
      const canChangeValue = matchingDeclarations.some(
        ({ priority }) =>
          !hasInlineValue || (priority === "important" && !hasInlineImportant),
      );
      if (styleRule.selectorText && canChangeValue) {
        try {
          if (element.matches(styleRule.selectorText)) return true;
        } catch {
          return true;
        }
      }
      const nestedRules = (rule as CSSGroupingRule).cssRules;
      if (nestedRules && matchesRule(nestedRules)) return true;
    }
    return false;
  };

  for (const sheet of Array.from(doc.styleSheets)) {
    try {
      if (matchesRule(sheet.cssRules)) return true;
    } catch {
      // ponytail: unreadable CSS can override normal inline values with !important.
      if (!hasInlineImportant) return true;
    }
  }
  return false;
}

function resolveAuthoredDirection(
  element: Element,
  doc: Document,
): "ltr" | "rtl" | undefined {
  let current: Element | null = element;
  while (current) {
    if (hasMatchingStylesheetValue(doc, current, "direction")) return undefined;
    const inlineDirection = (current as HTMLElement).style.direction
      .trim()
      .toLowerCase();
    if (inlineDirection === "ltr" || inlineDirection === "rtl") {
      return inlineDirection;
    }
    const dirAttribute = current.getAttribute("dir")?.trim().toLowerCase();
    if (dirAttribute === "auto") return undefined;
    if (dirAttribute === "ltr" || dirAttribute === "rtl") {
      return dirAttribute;
    }
    current = current.parentElement;
  }
  return "ltr";
}

function gridTrackCount(template: string): number {
  let count = 0;
  for (const track of gridTemplateTokens(template)) {
    if (/^\[[^\]]+\]$/.test(track)) continue;
    const repeat = track.match(/^repeat\(\s*(\d+)\s*,([\s\S]+)\)$/i);
    count += repeat ? Number(repeat[1]) * gridTrackCount(repeat[2]) : 1;
  }
  return count;
}

function gridTemplateTokens(template: string): string[] {
  const tokens: string[] = [];
  let token = "";
  let parenDepth = 0;
  let bracketDepth = 0;
  const flush = () => {
    if (token) tokens.push(token);
    token = "";
  };
  for (const character of template.trim()) {
    if (/\s/.test(character) && parenDepth === 0 && bracketDepth === 0) {
      flush();
      continue;
    }
    token += character;
    if (character === "(") parenDepth += 1;
    else if (character === ")") parenDepth = Math.max(0, parenDepth - 1);
    else if (character === "[") bracketDepth += 1;
    else if (character === "]") bracketDepth = Math.max(0, bracketDepth - 1);
  }
  flush();
  return tokens;
}

function gridTracks(template: string): string[] {
  const tokens = gridTemplateTokens(template).filter(
    (track) => track && !/^\[[^\]]+\]$/.test(track),
  );
  return tokens.flatMap((track) => {
    const repeat = track.match(/^repeat\(\s*(\d+)\s*,([\s\S]+)\)$/i);
    if (!repeat) return [track];
    return Array.from({ length: Number(repeat[1]) }, () =>
      gridTracks(repeat[2]),
    ).flat();
  });
}

function extendGridTracks(tracks: string[], minimumCount: number): string[] {
  const result = tracks.length ? [...tracks] : ["1fr"];
  const fill = result[result.length - 1] ?? "1fr";
  while (result.length < minimumCount) result.push(fill);
  return result;
}

function gridTrackPixels(
  tracks: string[],
  available: number,
  gap: number,
): number[] {
  const fixed = tracks.map((track) => {
    const px = cssPixelNumber(track);
    if (px) return { size: px, fr: 0 };
    const minmax = track.match(
      /^minmax\(\s*(\d+(?:\.\d+)?)px\s*,\s*([^,]+)\)$/i,
    );
    const fr = (minmax?.[2] ?? track).match(/(?:^|,)\s*(\d+(?:\.\d+)?)fr/);
    return {
      size: minmax ? Number(minmax[1]) : 0,
      fr: fr ? Number(fr[1]) : 0,
    };
  });
  const remaining = Math.max(
    0,
    available -
      gap * Math.max(0, tracks.length - 1) -
      fixed.reduce((sum, item) => sum + (item.fr ? 0 : item.size), 0),
  );
  const frTotal = fixed.reduce((sum, item) => sum + item.fr, 0);
  return fixed.map((item) =>
    item.fr
      ? Math.max(item.size, frTotal ? (remaining * item.fr) / frTotal : 0)
      : item.size,
  );
}

function gridLine(template: string, value: string, fallback: number): number {
  if (/^span(?:\s|$)/i.test(value.trim())) return fallback;
  const numeric = Number.parseInt(value, 10);
  if (Number.isFinite(numeric)) {
    return numeric < 0
      ? Math.max(1, gridTrackCount(template) + numeric + 2)
      : numeric;
  }
  const match = value.match(/^(?:[\w-]+\s+)?([\w-]+)$/)?.[1];
  if (!match) return fallback;
  for (const group of template.matchAll(/\[([^\]]+)\]/g)) {
    if (group[1].split(/\s+/).includes(match)) {
      return gridTrackCount(template.slice(0, group.index ?? 0)) + 1;
    }
  }
  return fallback;
}

function gridStartValue(
  style: CSSStyleDeclaration,
  axis: "column" | "row",
): string {
  const start = axis === "column" ? style.gridColumnStart : style.gridRowStart;
  if (start) return start;
  const shorthand = axis === "column" ? style.gridColumn : style.gridRow;
  return shorthand.split("/")[0]?.trim() ?? "";
}

function gridStartIndex(
  style: CSSStyleDeclaration,
  axis: "column" | "row",
  template: string,
): number | undefined {
  const value = gridStartValue(style, axis);
  if (!value || /^auto$/i.test(value)) return undefined;
  const line = gridLine(template, value, Number.NaN);
  return Number.isFinite(line) ? line : undefined;
}

function gridSpan(style: CSSStyleDeclaration, axis: "column" | "row") {
  const shorthand = axis === "column" ? style.gridColumn : style.gridRow;
  const end = axis === "column" ? style.gridColumnEnd : style.gridRowEnd;
  const values = [gridStartValue(style, axis), end, shorthand.split("/")[1]];
  for (const value of values) {
    const match = value?.trim().match(/^span\s+(\d+)/i);
    if (match) return Math.max(1, Number(match[1]));
  }
  return 1;
}

export function findAutoLayoutInsertionAnchor(
  container: ParsedScreenPrimitive,
  screenPrimitives: ParsedScreenPrimitive[],
  localPoint: Point,
  excludeNodeId: string | null,
): {
  anchorNodeId: string;
  anchorProjectionNodeId?: string;
  placement: "before" | "after";
  guidePlacement: "before" | "after";
} | null {
  const axis = container.autoLayoutAxis;
  if (!axis || container.autoLayoutOrderKnown === false) return null;
  let best: ParsedScreenPrimitive | null = null;
  let bestDistance = Infinity;
  let placement: "before" | "after" = "after";
  let guidePlacement: "before" | "after" = "after";
  for (const sibling of screenPrimitives) {
    if (container.projectionIdentity) {
      if (
        sibling.parentProjectionNodeId !== container.projectionIdentity.nodeId
      ) {
        continue;
      }
    } else if (sibling.parentNodeId !== container.nodeId) {
      continue;
    }
    if (excludeNodeId && primitiveMatchesNodeId(sibling, excludeNodeId)) {
      continue;
    }
    const center =
      axis === "x"
        ? sibling.localLeft + sibling.localWidth / 2
        : sibling.localTop + sibling.localHeight / 2;
    const pointer = axis === "x" ? localPoint.x : localPoint.y;
    const gridHasRows =
      container.autoLayoutGrid === true &&
      screenPrimitives.some(
        (candidate) =>
          candidate.parentNodeId === container.nodeId &&
          candidate.localTop !== sibling.localTop,
      );
    const distance =
      container.autoLayoutWrapped || gridHasRows
        ? Math.hypot(
            localPoint.x - (sibling.localLeft + sibling.localWidth / 2),
            localPoint.y - (sibling.localTop + sibling.localHeight / 2),
          )
        : Math.abs(pointer - center);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = sibling;
      guidePlacement = pointer < center ? "before" : "after";
      const reversesMainAxis =
        (container.autoLayoutFlexDirection?.endsWith("-reverse") ?? false) !==
        (axis === "x" && container.autoLayoutDirection === "rtl");
      placement = reversesMainAxis
        ? guidePlacement === "before"
          ? "after"
          : "before"
        : guidePlacement;
    }
  }
  if (!best) return null;
  return {
    anchorNodeId: best.nodeId,
    ...(best.projectionIdentity
      ? { anchorProjectionNodeId: best.projectionIdentity.nodeId }
      : {}),
    placement,
    guidePlacement,
  };
}

export function getPrimitiveLowZoomHitRect(
  primitive: ParsedScreenPrimitive,
  zoom: number,
  minimumScreenPixels = 6,
): FrameGeometry {
  const scale = Math.max(0.0001, zoom / 100);
  const minimumWorldSize = minimumScreenPixels / scale;
  const width = Math.max(primitive.localWidth, minimumWorldSize);
  const height = Math.max(primitive.localHeight, minimumWorldSize);
  return {
    x: primitive.localLeft - (width - primitive.localWidth) / 2,
    y: primitive.localTop - (height - primitive.localHeight) / 2,
    width,
    height,
  };
}

export function isPrimitiveContainer(args: {
  tagName: string;
  primitiveKind: string;
  display: string;
  borderRadius: string;
}): boolean {
  const isDiv = [
    "div",
    "section",
    "main",
    "header",
    "footer",
    "article",
    "nav",
    "aside",
  ].includes(args.tagName.toLowerCase());
  const primitiveKind = args.primitiveKind.toLowerCase();
  const isEllipse =
    args.borderRadius === "50%" || args.borderRadius === "50% 50% 50% 50%";
  const isTextAutoSize = args.display === "inline-block";
  const isAutoLayout =
    args.display === "flex" ||
    args.display === "inline-flex" ||
    args.display === "grid" ||
    args.display === "inline-grid";
  const isCanvasContainer =
    isDiv &&
    (primitiveKind === "rectangle" ||
      primitiveKind === "rect" ||
      primitiveKind === "frame");
  return (
    isDiv &&
    !isEllipse &&
    !isTextAutoSize &&
    (isAutoLayout || isCanvasContainer)
  );
}

export const primitiveParseCache = new Map<string, ParsedScreenPrimitive[]>();
const PRIMITIVE_PARSE_CACHE_MAX = 64;
const PRIMITIVE_IDENTITY_CACHE_MAX = 64;
const primitiveParseIdentityCache = new Map<
  string,
  {
    content: string;
    sourceKey: string;
    viewportKey: string;
    result: ParsedScreenPrimitive[];
  }
>();

function rememberPrimitiveIdentity(
  screenId: string,
  content: string,
  sourceKey: string,
  viewportKey: string,
  result: ParsedScreenPrimitive[],
) {
  primitiveParseIdentityCache.delete(screenId);
  if (primitiveParseIdentityCache.size >= PRIMITIVE_IDENTITY_CACHE_MAX) {
    const oldestId = primitiveParseIdentityCache.keys().next().value;
    if (oldestId !== undefined) primitiveParseIdentityCache.delete(oldestId);
  }
  primitiveParseIdentityCache.set(screenId, {
    content,
    sourceKey,
    viewportKey,
    result,
  });
}

export function __clearPrimitiveParseCachesForTests() {
  primitiveParseCache.clear();
  primitiveParseIdentityCache.clear();
}

export function __getPrimitiveParseCacheSizesForTests() {
  return {
    parsed: primitiveParseCache.size,
    identity: primitiveParseIdentityCache.size,
  };
}

type InlineNumericProperty =
  | "width"
  | "height"
  | "left"
  | "top"
  | "paddingLeft"
  | "paddingRight"
  | "paddingTop"
  | "paddingBottom"
  | "borderLeftWidth"
  | "borderRightWidth"
  | "borderTopWidth"
  | "borderBottomWidth"
  | "marginLeft"
  | "marginRight"
  | "marginTop"
  | "marginBottom"
  | "gap"
  | "rowGap"
  | "columnGap";

type AuthoredSizeAxis = "x" | "y";
interface AuthoredFlow {
  children: Element[];
  indexByElement: Map<Element, number>;
  // extentBefore[axis][n] is the space the first n children take up.
  extentBefore: Partial<Record<AuthoredSizeAxis, number[]>>;
}
interface AuthoredLayoutCache {
  sizes: Map<Element, Partial<Record<AuthoredSizeAxis, number>>>;
  flows: Map<Element, AuthoredFlow>;
}

function createAuthoredLayoutCache(): AuthoredLayoutCache {
  return { sizes: new Map(), flows: new Map() };
}

function inlineNumber(element: Element, property: InlineNumericProperty) {
  const value = (element as HTMLElement).style[property];
  const parsed = Number.parseFloat(String(value || ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function elementInlineSize(
  element: Element,
  axis: "x" | "y",
  cache?: AuthoredLayoutCache,
  visiting?: Set<Element>,
) {
  return authoredElementSize(element, axis, cache, visiting);
}

function parseAuthoredLength(value: string | undefined, reference: number) {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();
  if (
    !normalized ||
    normalized === "auto" ||
    normalized === "fit-content" ||
    normalized.startsWith("fit-content(")
  ) {
    return null;
  }
  if (/^[+-]?0(?:\.0+)?$/.test(normalized)) return 0;
  const px = normalized.match(/^(-?\d+(?:\.\d+)?)px$/);
  if (px?.[1]) return Number(px[1]);
  const percent = normalized.match(/^(-?\d+(?:\.\d+)?)%$/);
  if (percent?.[1] && reference >= 0) {
    return (Number(percent[1]) / 100) * reference;
  }
  return null;
}

function isKnownPixelLength(value: string) {
  const normalized = value.trim().toLowerCase();
  return (
    !normalized ||
    /^[+-]?0(?:\.0+)?(?:px)?$/.test(normalized) ||
    /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)px$/.test(normalized)
  );
}

function isZeroCssLength(value: string) {
  const normalized = value.trim().toLowerCase();
  return !normalized || /^[+-]?0(?:\.0+)?(?:px)?$/.test(normalized);
}

function flexBasisValue(element: Element) {
  const style = (element as HTMLElement).style;
  const explicit = style.flexBasis.trim().toLowerCase();
  if (explicit) return explicit;

  const shorthand = style.flex.trim().toLowerCase();
  if (!shorthand || ["auto", "initial", "none"].includes(shorthand)) {
    return null;
  }
  const tokens = shorthand.split(/\s+/);
  if (tokens.length === 1 && /^\d+(?:\.\d+)?$/.test(tokens[0] ?? "")) {
    return "0%";
  }
  if (
    tokens.length === 2 &&
    tokens.every((token) => /^\d+(?:\.\d+)?$/.test(token))
  ) {
    return "0%";
  }
  if (tokens.length >= 3) return tokens[2] ?? null;
  if (tokens.length === 2) return tokens[1] ?? null;
  return null;
}

function hasUnsupportedFlexBasis(element: Element, reference: number) {
  const value = flexBasisValue(element);
  if (!value || value === "auto") return false;
  return parseAuthoredLength(value, reference) === null;
}

function mainAxisGapIsKnown(parent: Element, axis: AuthoredSizeAxis) {
  const style = (parent as HTMLElement).style;
  const axisGap = style.getPropertyValue(
    axis === "x" ? "column-gap" : "row-gap",
  );
  if (axisGap.trim()) return isKnownPixelLength(axisGap);
  const shorthand = style.gap.trim().split(/\s+/).filter(Boolean);
  const value = shorthand[axis === "x" ? Math.min(1, shorthand.length - 1) : 0];
  return isKnownPixelLength(value ?? "");
}

function mainAxisMarginsAreKnown(element: Element, axis: AuthoredSizeAxis) {
  const style = (element as HTMLElement).style;
  const physical =
    axis === "x"
      ? ["margin-left", "margin-right"]
      : ["margin-top", "margin-bottom"];
  const logical =
    axis === "x"
      ? ["margin-inline", "margin-inline-start", "margin-inline-end"]
      : ["margin-block", "margin-block-start", "margin-block-end"];
  return (
    physical.every((property) =>
      isKnownPixelLength(style.getPropertyValue(property)),
    ) &&
    logical.every((property) =>
      isZeroCssLength(style.getPropertyValue(property)),
    )
  );
}

function hasUnknownInlineBoxGeometry(element: Element) {
  const style = (element as HTMLElement).style;
  const boxSizing = style.boxSizing.trim().toLowerCase();
  return (
    [
      "padding-top",
      "padding-right",
      "padding-bottom",
      "padding-left",
      "border-top-width",
      "border-right-width",
      "border-bottom-width",
      "border-left-width",
    ].some(
      (property) => !isKnownPixelLength(style.getPropertyValue(property)),
    ) ||
    (!!boxSizing && !["content-box", "border-box"].includes(boxSizing))
  );
}

function hasUnknownInlineFlexSizing(element: Element, axis: AuthoredSizeAxis) {
  const style = (element as HTMLElement).style;
  const dimension = style.getPropertyValue(axis === "x" ? "width" : "height");
  const minimum = style.getPropertyValue(
    axis === "x" ? "min-width" : "min-height",
  );
  const maximum = style.getPropertyValue(
    axis === "x" ? "max-width" : "max-height",
  );
  const normalizedDimension = dimension.trim().toLowerCase();
  const flex = style.flex.trim().toLowerCase();
  const dynamicFlexValue =
    /\b(?:var|env|attr|calc|min|max|clamp)\s*\(|\b(?:initial|inherit|unset|revert(?:-layer)?)\b/;
  const literalFlexShorthand =
    /^(?:none|(?:\d+(?:\.\d+)?)(?:\s+\d+(?:\.\d+)?(?:\s+(?:\d+(?:\.\d+)?(?:px|%)?|auto))?)?)$/;
  const authoredDimensionIsModeled =
    !normalizedDimension ||
    ["auto", "fit-content"].includes(normalizedDimension) ||
    normalizedDimension.startsWith("fit-content(") ||
    parseAuthoredLength(normalizedDimension, 1) !== null;

  return (
    !authoredDimensionIsModeled ||
    (flex !== "" && !literalFlexShorthand.test(flex)) ||
    dynamicFlexValue.test(style.flexGrow) ||
    dynamicFlexValue.test(style.flexShrink) ||
    dynamicFlexValue.test(style.flexBasis) ||
    (!!minimum.trim() && !isZeroCssLength(minimum)) ||
    (!!maximum.trim() && maximum.trim().toLowerCase() !== "none")
  );
}

function hasUnsupportedFlexWritingMode(doc: Document, element: Element) {
  let current: Element | null = element;
  while (current) {
    const writingMode = (current as HTMLElement).style.writingMode
      .trim()
      .toLowerCase();
    if (writingMode && writingMode !== "horizontal-tb") return true;
    if (
      hasMatchingStylesheetValue(
        doc,
        current,
        "writing-mode",
        true,
        (value) => value.trim().toLowerCase() !== "horizontal-tb",
      )
    ) {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

function isOutOfFlow(element: Element) {
  const position = (element as HTMLElement).style.position;
  return position === "absolute" || position === "fixed";
}

function flexOrder(element: Element) {
  const value = Number.parseInt((element as HTMLElement).style.order, 10);
  return Number.isFinite(value) ? value : 0;
}

function flexFlowChildren(parent: Element) {
  return Array.from(parent.children)
    .filter((child) => !isOutOfFlow(child))
    .map((child, domIndex) => ({ child, domIndex, order: flexOrder(child) }))
    .sort(
      (left, right) =>
        left.order - right.order || left.domIndex - right.domIndex,
    )
    .map(({ child }) => child);
}

function hasAnonymousFlexItems(parent: Element) {
  return Array.from(parent.childNodes).some(
    (node) => node.nodeType === 3 && Boolean(node.textContent?.trim()),
  );
}

function elementBoxDecorationSize(element: Element, axis: AuthoredSizeAxis) {
  return axis === "x"
    ? inlineNumber(element, "paddingLeft") +
        inlineNumber(element, "paddingRight") +
        inlineNumber(element, "borderLeftWidth") +
        inlineNumber(element, "borderRightWidth")
    : inlineNumber(element, "paddingTop") +
        inlineNumber(element, "paddingBottom") +
        inlineNumber(element, "borderTopWidth") +
        inlineNumber(element, "borderBottomWidth");
}

function elementOuterSize(
  element: Element,
  axis: AuthoredSizeAxis,
  cache?: AuthoredLayoutCache,
  visiting?: Set<Element>,
) {
  const size = elementInlineSize(element, axis, cache, visiting);
  const style = (element as HTMLElement).style;
  if (style.boxSizing === "border-box") return size;

  const dimension = style[axis === "x" ? "width" : "height"];
  const parent = element.parentElement;
  const reference = parent
    ? parentContentSize(
        parent,
        axis,
        cache ?? createAuthoredLayoutCache(),
        visiting ?? new Set(),
      )
    : 0;
  const explicitDimension = parseAuthoredLength(dimension, reference) !== null;
  const explicitFlexBasis =
    parent !== null && flexMainAxis(parent) === axis
      ? flexBasis(element, reference) !== null
      : false;
  return (
    size +
    (explicitDimension || explicitFlexBasis
      ? elementBoxDecorationSize(element, axis)
      : 0)
  );
}

function hasAutoMainAxisMargin(element: Element, axis: AuthoredSizeAxis) {
  const style = (element as HTMLElement).style;
  const properties =
    axis === "x"
      ? [
          "margin-left",
          "margin-right",
          "margin-inline-start",
          "margin-inline-end",
        ]
      : [
          "margin-top",
          "margin-bottom",
          "margin-block-start",
          "margin-block-end",
        ];
  return properties.some(
    (property) =>
      style.getPropertyValue(property).trim().toLowerCase() === "auto",
  );
}

function flexBasis(element: Element, reference: number) {
  const style = (element as HTMLElement).style;
  const explicit = parseAuthoredLength(style.flexBasis, reference);
  if (explicit !== null) return explicit;

  const shorthand = (style.flex || "").trim();
  if (!shorthand) return null;
  const tokens = shorthand.split(/\s+/);
  const shorthandKeyword = tokens[0]?.toLowerCase();
  if (
    shorthandKeyword === "auto" ||
    shorthandKeyword === "initial" ||
    shorthandKeyword === "none"
  ) {
    return null;
  }
  if (tokens.length === 1) {
    return parseAuthoredLength(tokens[0], reference) ?? 0;
  }
  if (tokens.length >= 3) {
    return parseAuthoredLength(tokens[2], reference);
  }
  if (
    tokens.length === 2 &&
    tokens.every((token) => /^-?\d+(?:\.\d+)?$/.test(token))
  ) {
    return 0;
  }
  return parseAuthoredLength(tokens[1], reference);
}

function flexGrow(element: Element) {
  const style = (element as HTMLElement).style;
  const explicit = Number.parseFloat(style.flexGrow || "");
  if (Number.isFinite(explicit)) return Math.max(0, explicit);
  const shorthand = (style.flex || "").trim().split(/\s+/)[0];
  const parsed = Number.parseFloat(shorthand || "");
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

function flexGrowIsPreciselyModeled(
  element: Element,
  axis: AuthoredSizeAxis,
  reference: number,
) {
  const style = (element as HTMLElement).style;
  const growToken = style.flexGrow.trim() || style.flex.trim().split(/\s+/)[0];
  const grow = Number(growToken);
  if (!Number.isFinite(grow) || grow <= 0) return false;
  return (
    flexBasis(element, reference) !== null ||
    parseAuthoredLength(style[axis === "x" ? "width" : "height"], reference) !==
      null
  );
}

function flexMainAxis(parent: Element): AuthoredSizeAxis | null {
  const style = (parent as HTMLElement).style;
  if (style.display !== "flex" && style.display !== "inline-flex") return null;
  return (style.flexDirection || "row").startsWith("column") ? "y" : "x";
}

function flexMainAxisGap(parent: Element, axis: AuthoredSizeAxis) {
  const style = (parent as HTMLElement).style;
  const axisProperty = axis === "x" ? "columnGap" : "rowGap";
  if (style[axisProperty].trim()) return inlineNumber(parent, axisProperty);
  const shorthand = style.gap.trim().split(/\s+/).filter(Boolean);
  const value = shorthand[axis === "x" ? Math.min(1, shorthand.length - 1) : 0];
  const parsed = Number.parseFloat(value || "");
  return Number.isFinite(parsed) ? parsed : 0;
}

function parentContentSize(
  parent: Element,
  axis: AuthoredSizeAxis,
  cache: AuthoredLayoutCache,
  visiting: Set<Element>,
) {
  const size = authoredElementSize(parent, axis, cache, visiting);
  const style = (parent as HTMLElement).style;
  const padding =
    axis === "x"
      ? inlineNumber(parent, "paddingLeft") +
        inlineNumber(parent, "paddingRight") +
        inlineNumber(parent, "borderLeftWidth") +
        inlineNumber(parent, "borderRightWidth")
      : inlineNumber(parent, "paddingTop") +
        inlineNumber(parent, "paddingBottom") +
        inlineNumber(parent, "borderTopWidth") +
        inlineNumber(parent, "borderBottomWidth");
  return style.boxSizing === "border-box" ? Math.max(0, size - padding) : size;
}

function authoredGridTrackSize(
  element: Element,
  parent: Element,
  axis: AuthoredSizeAxis,
  reference: number,
  cache: AuthoredLayoutCache,
  visiting: Set<Element>,
) {
  const parentStyle = (parent as HTMLElement).style;
  const template =
    axis === "x"
      ? parentStyle.gridTemplateColumns
      : parentStyle.gridTemplateRows;
  const tracks = gridTracks(template);
  const line = gridStartIndex(
    (element as HTMLElement).style,
    axis === "x" ? "column" : "row",
    template,
  );
  if (!tracks.length || line === undefined || line < 1) return reference;
  return (
    gridTrackPixels(
      tracks,
      parentContentSize(parent, axis, cache, visiting),
      cssPixelNumber(
        parentStyle[axis === "x" ? "columnGap" : "rowGap"] || parentStyle.gap,
      ),
    )[line - 1] ?? reference
  );
}

function flexItemBaseSize(
  element: Element,
  axis: AuthoredSizeAxis,
  reference: number,
  cache: AuthoredLayoutCache,
  visiting: Set<Element>,
) {
  const basis = flexBasis(element, reference);
  if (basis !== null) return basis;
  const style = (element as HTMLElement).style;
  const authored = parseAuthoredLength(
    style[axis === "x" ? "width" : "height"],
    reference,
  );
  if (authored !== null) return authored;
  if (
    (element.getAttribute("data-an-primitive") || "").toLowerCase() === "text"
  ) {
    return authoredTextIntrinsicSize(element)[
      axis === "x" ? "width" : "height"
    ];
  }
  return intrinsicContentSize(element, axis, cache, visiting);
}

function flexAvailableSize(
  element: Element,
  axis: AuthoredSizeAxis,
  parent: Element,
  available: number,
  cache: AuthoredLayoutCache,
  visiting: Set<Element>,
) {
  if (flexMainAxis(parent) !== axis) return available;
  const children = Array.from(parent.children).filter(
    (child) => !isOutOfFlow(child),
  );
  const gap = flexMainAxisGap(parent, axis);
  let fixed = Math.max(0, children.length - 1) * gap;
  let growTotal = 0;
  let growBase = 0;
  for (const child of children) {
    const grow = flexGrow(child);
    const base = flexItemBaseSize(child, axis, available, cache, visiting);
    const leadingMargin = inlineNumber(
      child,
      axis === "x" ? "marginLeft" : "marginTop",
    );
    const trailingMargin = inlineNumber(
      child,
      axis === "x" ? "marginRight" : "marginBottom",
    );
    if (grow > 0) {
      growTotal += grow;
      growBase += base + leadingMargin + trailingMargin;
      continue;
    }
    fixed += base + leadingMargin + trailingMargin;
  }
  if (growTotal <= 0) return 0;
  return (
    flexItemBaseSize(element, axis, available, cache, visiting) +
    Math.max(0, available - fixed - growBase) * (flexGrow(element) / growTotal)
  );
}

function intrinsicContentSize(
  element: Element,
  axis: AuthoredSizeAxis,
  cache: AuthoredLayoutCache,
  visiting: Set<Element>,
) {
  const leading =
    axis === "x"
      ? inlineNumber(element, "paddingLeft") +
        inlineNumber(element, "borderLeftWidth")
      : inlineNumber(element, "paddingTop") +
        inlineNumber(element, "borderTopWidth");
  const trailing =
    axis === "x"
      ? inlineNumber(element, "paddingRight") +
        inlineNumber(element, "borderRightWidth")
      : inlineNumber(element, "paddingBottom") +
        inlineNumber(element, "borderBottomWidth");
  const elementPosition = authoredElementPosition(element, cache, visiting);
  let extent = leading + trailing;
  for (const child of Array.from(element.children)) {
    if (isOutOfFlow(child)) continue;
    const childPosition = authoredElementPosition(child, cache, visiting);
    const offset =
      axis === "x"
        ? childPosition.x - elementPosition.x
        : childPosition.y - elementPosition.y;
    extent = Math.max(
      extent,
      Math.max(leading, offset) +
        authoredElementSize(child, axis, cache, visiting) +
        trailing,
    );
  }
  return Math.max(0, extent);
}

function authoredElementSize(
  element: Element,
  axis: AuthoredSizeAxis,
  cache: AuthoredLayoutCache = createAuthoredLayoutCache(),
  visiting: Set<Element> = new Set(),
): number {
  const cached = cache.sizes.get(element)?.[axis];
  if (cached !== undefined) return cached;
  if (visiting.has(element)) return 0;
  visiting.add(element);

  const style = (element as HTMLElement).style;
  const parent = element.parentElement;
  const reference = parent
    ? parentContentSize(parent, axis, cache, visiting)
    : 0;
  const authored = parseAuthoredLength(
    style[axis === "x" ? "width" : "height"],
    reference,
  );
  const flexMainAxisBasis =
    parent && flexMainAxis(parent) === axis
      ? flexBasis(element, reference)
      : null;
  let size =
    parent &&
    flexMainAxis(parent) === axis &&
    flexGrow(element) > 0 &&
    (authored === null || flexMainAxisBasis !== null)
      ? flexAvailableSize(element, axis, parent, reference, cache, visiting)
      : (flexMainAxisBasis ?? authored);
  const authoredValue = style[axis === "x" ? "width" : "height"]
    .trim()
    .toLowerCase();

  if (size === null) {
    const primitiveKind = (
      element.getAttribute("data-an-primitive") || ""
    ).toLowerCase();
    if (primitiveKind === "text") {
      size =
        authoredTextIntrinsicSize(element)[axis === "x" ? "width" : "height"];
    } else if (
      authoredValue === "fit-content" ||
      authoredValue.startsWith("fit-content(")
    ) {
      size = intrinsicContentSize(element, axis, cache, visiting);
    } else if (parent) {
      const parentStyle = (parent as HTMLElement).style;
      const parentDisplay = parentStyle.display;
      const parentIsGrid =
        parentDisplay === "grid" || parentDisplay === "inline-grid";
      const mainAxis = flexMainAxis(parent);
      const isOutOfFlow =
        style.position === "absolute" || style.position === "fixed";
      if (!isOutOfFlow && (parentIsGrid || mainAxis !== null)) {
        if (mainAxis === axis && flexGrow(element) > 0) {
          size = flexAvailableSize(
            element,
            axis,
            parent,
            reference,
            cache,
            visiting,
          );
        } else if (mainAxis === axis) {
          size = flexItemBaseSize(element, axis, reference, cache, visiting);
        } else if (parentIsGrid) {
          size = authoredGridTrackSize(
            element,
            parent,
            axis,
            reference,
            cache,
            visiting,
          );
        } else if (mainAxis !== axis) {
          const alignSelf =
            style.alignSelf || parentStyle.alignItems || "stretch";
          if (alignSelf === "stretch" || parentIsGrid) size = reference;
        }
      } else if (
        axis === "x" &&
        !isOutOfFlow &&
        element.tagName.toLowerCase() === "div"
      ) {
        size = reference;
      }
    }
  }

  const resolved = Math.max(0, size ?? 0);
  visiting.delete(element);
  const current = cache.sizes.get(element) ?? {};
  current[axis] = resolved;
  cache.sizes.set(element, current);
  return resolved;
}

function hasNestedGridAncestor(element: Element) {
  let ancestor = element.parentElement;
  while (ancestor) {
    const display = (ancestor as HTMLElement).style.display;
    if (
      (display === "grid" || display === "inline-grid") &&
      ancestor !== element.parentElement
    ) {
      return true;
    }
    ancestor = ancestor.parentElement;
  }
  return false;
}

function cssPixelNumber(value: string | null | undefined) {
  const match = String(value || "")
    .trim()
    .match(/^(-?\d+(?:\.\d+)?)px$/i);
  const parsed = match?.[1] ? Number(match[1]) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

function estimatedTextLineWidth(
  text: string,
  fontSize: number,
  letterSpacing: number,
) {
  let width = 0;
  for (const character of Array.from(text)) {
    if (/\s/.test(character)) width += fontSize * 0.33;
    else if (/[MW@#%&]/.test(character)) width += fontSize * 0.82;
    else if (/[ilI1|.,'`:;]/.test(character)) width += fontSize * 0.3;
    else if (character.codePointAt(0)! > 0xff) width += fontSize;
    else width += fontSize * 0.56;
  }
  return Math.max(
    1,
    width + Math.max(0, Array.from(text).length - 1) * letterSpacing,
  );
}

export function authoredTextIntrinsicSize(element: Element) {
  const style = (element as HTMLElement).style;
  const fontSize = Math.max(1, cssPixelNumber(style.fontSize) || 16);
  const numericLineHeight = Number.parseFloat(style.lineHeight);
  const lineHeight = Math.max(
    1,
    cssPixelNumber(style.lineHeight) ||
      (Number.isFinite(numericLineHeight) && numericLineHeight > 0
        ? numericLineHeight * fontSize
        : fontSize * 1.2),
  );
  const letterSpacing = cssPixelNumber(style.letterSpacing);
  const whiteSpace = style.whiteSpace || "normal";
  const preservesLines = /^(?:pre|pre-wrap|pre-line|break-spaces)$/.test(
    whiteSpace,
  );
  const rawText = element.textContent || "";
  const lines = preservesLines
    ? rawText.split(/\r?\n/)
    : [rawText.replace(/\s+/g, " ").trim()];
  const lineWidths = lines.map((line) =>
    estimatedTextLineWidth(line, fontSize, letterSpacing),
  );
  const authoredWidth = cssPixelNumber(style.width);
  const maxWidth = cssPixelNumber(style.maxWidth);
  const wrapWidth = authoredWidth || maxWidth;
  const mayWrap =
    wrapWidth > 0 && whiteSpace !== "nowrap" && whiteSpace !== "pre";
  const visualLineCount = lineWidths.reduce(
    (count, width) =>
      count + (mayWrap ? Math.max(1, Math.ceil(width / wrapWidth)) : 1),
    0,
  );
  const naturalWidth = Math.max(1, ...lineWidths);
  return {
    width: Math.max(
      1,
      authoredWidth ||
        (maxWidth ? Math.min(naturalWidth, maxWidth) : naturalWidth),
    ),
    height: Math.max(
      1,
      cssPixelNumber(style.height) || Math.max(1, visualLineCount) * lineHeight,
    ),
  };
}

function authoredFlow(parent: Element, cache: AuthoredLayoutCache) {
  let flow = cache.flows.get(parent);
  if (!flow) {
    const children =
      flexMainAxis(parent) === null
        ? Array.from(parent.children).filter((child) => !isOutOfFlow(child))
        : flexFlowChildren(parent);
    flow = {
      children,
      indexByElement: new Map(children.map((child, index) => [child, index])),
      extentBefore: {},
    };
    cache.flows.set(parent, flow);
  }
  return flow;
}

// Extends a running total per parent, so positioning every child of a long
// list doesn't measure all of the earlier siblings again for each one.
function precedingFlowExtent(
  element: Element,
  parent: Element,
  axis: AuthoredSizeAxis,
  cache: AuthoredLayoutCache,
  visiting: Set<Element>,
) {
  const flow = authoredFlow(parent, cache);
  const index = flow.indexByElement.get(element);
  if (index === undefined) return 0;
  const gap = flexMainAxis(parent) === null ? 0 : flexMainAxisGap(parent, axis);
  const extents = (flow.extentBefore[axis] ??= [0]);
  let measured = Math.min(index, extents.length - 1);
  let extent = extents[measured] ?? 0;
  for (const sibling of flow.children.slice(measured, index)) {
    extent +=
      elementOuterSize(sibling, axis, cache, visiting) +
      inlineNumber(sibling, axis === "x" ? "marginLeft" : "marginTop") +
      inlineNumber(sibling, axis === "x" ? "marginRight" : "marginBottom") +
      gap;
    measured += 1;
    // A sibling still being measured reports a provisional 0 and stays out of
    // the size cache; totals that include it must not be kept either.
    if (
      extents.length === measured &&
      cache.sizes.get(sibling)?.[axis] !== undefined
    ) {
      extents.push(extent);
    }
  }
  return extent;
}

export function authoredElementPosition(
  element: Element,
  cache: AuthoredLayoutCache = createAuthoredLayoutCache(),
  visiting: Set<Element> = new Set(),
): Point {
  let x = 0;
  let y = 0;
  let cursor: Element | null = element;

  while (cursor && cursor.parentElement) {
    const htmlCursor = cursor as HTMLElement;
    const style = htmlCursor.style;
    const parent: Element = cursor.parentElement;
    if (style.position === "fixed") {
      x += inlineNumber(cursor, "left");
      y += inlineNumber(cursor, "top");
      break;
    }
    if (style.position === "absolute") {
      x += inlineNumber(cursor, "left");
      y += inlineNumber(cursor, "top");
    } else {
      const parentStyle = (parent as HTMLElement).style;
      x +=
        inlineNumber(parent, "paddingLeft") +
        inlineNumber(parent, "borderLeftWidth");
      y +=
        inlineNumber(parent, "paddingTop") +
        inlineNumber(parent, "borderTopWidth");
      const display = parentStyle.display;
      const isFlex = display === "flex" || display === "inline-flex";
      const isGrid = display === "grid" || display === "inline-grid";
      const isRow =
        isFlex && !(parentStyle.flexDirection || "row").startsWith("column");
      const reversesFlexFlow =
        isFlex &&
        (parentStyle.flexDirection || "row").endsWith("-reverse") !==
          (isRow &&
            resolveAuthoredDirection(parent, parent.ownerDocument) === "rtl");
      if (isFlex) {
        if (reversesFlexFlow) {
          const axis = isRow ? "x" : "y";
          const precedingExtent = precedingFlowExtent(
            cursor,
            parent,
            axis,
            cache,
            visiting,
          );
          const contentEnd = parentContentSize(parent, axis, cache, visiting);
          const offset =
            contentEnd -
            precedingExtent -
            elementOuterSize(cursor, axis, cache, visiting) -
            inlineNumber(cursor, axis === "x" ? "marginRight" : "marginBottom");
          if (axis === "x") x += offset;
          else y += offset;
        } else if (isRow) {
          x += inlineNumber(cursor, "marginLeft");
        } else {
          y += inlineNumber(cursor, "marginTop");
        }
      }
      if (isGrid) {
        const columnValue = gridStartValue(style, "column");
        const rowValue = gridStartValue(style, "row");
        const autoChildren = authoredFlow(parent, cache).children;
        const columns = gridTracks(parentStyle.gridTemplateColumns);
        const rows = gridTracks(parentStyle.gridTemplateRows);
        const baseColumnCount = Math.max(1, columns.length);
        const baseRowCount = Math.max(1, rows.length);
        const columnTracks = extendGridTracks(
          columns,
          parentStyle.gridAutoFlow.includes("column")
            ? Math.ceil(autoChildren.length / baseRowCount)
            : baseColumnCount,
        );
        const rowTracks = extendGridTracks(
          rows,
          parentStyle.gridAutoFlow.includes("column")
            ? baseRowCount
            : Math.ceil(autoChildren.length / columnTracks.length),
        );
        const columnCount = columnTracks.length;
        const rowCount = rowTracks.length;
        const occupied = new Set<string>();
        for (const sibling of autoChildren) {
          const siblingStyle = (sibling as HTMLElement).style;
          const explicitColumn = gridStartIndex(
            siblingStyle,
            "column",
            parentStyle.gridTemplateColumns,
          );
          const explicitRow = gridStartIndex(
            siblingStyle,
            "row",
            parentStyle.gridTemplateRows,
          );
          if (explicitColumn !== undefined || explicitRow !== undefined) {
            const rowStart = explicitRow ?? 1;
            const rowEnd = rowStart + gridSpan(siblingStyle, "row");
            const columnStart = explicitColumn ?? 1;
            const columnEnd = columnStart + gridSpan(siblingStyle, "column");
            for (let row = rowStart; row < rowEnd; row += 1) {
              for (let column = columnStart; column < columnEnd; column += 1) {
                occupied.add(`${row}:${column}`);
              }
            }
          }
        }
        let autoSlot = 0;
        for (const sibling of autoChildren) {
          const siblingStyle = (sibling as HTMLElement).style;
          const explicitColumn = gridStartIndex(
            siblingStyle,
            "column",
            parentStyle.gridTemplateColumns,
          );
          const explicitRow = gridStartIndex(
            siblingStyle,
            "row",
            parentStyle.gridTemplateRows,
          );
          const hasExplicit =
            explicitColumn !== undefined || explicitRow !== undefined;
          if (hasExplicit) continue;
          if (parentStyle.gridAutoFlow.includes("dense")) autoSlot = 0;
          while (true) {
            const row = parentStyle.gridAutoFlow.includes("column")
              ? (autoSlot % rowCount) + 1
              : Math.floor(autoSlot / columnCount) + 1;
            const column = parentStyle.gridAutoFlow.includes("column")
              ? Math.floor(autoSlot / rowCount) + 1
              : (autoSlot % columnCount) + 1;
            const rowSpan = gridSpan(siblingStyle, "row");
            const columnSpan = gridSpan(siblingStyle, "column");
            const rowFitsExplicitTracks =
              row > rowCount ? true : row + rowSpan - 1 <= rowCount;
            const columnFitsExplicitTracks =
              column > columnCount
                ? true
                : column + columnSpan - 1 <= columnCount;
            const fitsExplicitTracks =
              rowFitsExplicitTracks && columnFitsExplicitTracks;
            const fits =
              fitsExplicitTracks &&
              Array.from({ length: rowSpan }).every((_, rowOffset) =>
                Array.from({ length: columnSpan }).every(
                  (_, columnOffset) =>
                    !occupied.has(
                      `${row + rowOffset}:${column + columnOffset}`,
                    ),
                ),
              );
            if (fits) break;
            autoSlot += 1;
          }
          if (sibling === cursor) break;
          const row = parentStyle.gridAutoFlow.includes("column")
            ? (autoSlot % rowCount) + 1
            : Math.floor(autoSlot / columnCount) + 1;
          const column = parentStyle.gridAutoFlow.includes("column")
            ? Math.floor(autoSlot / rowCount) + 1
            : (autoSlot % columnCount) + 1;
          for (
            let rowOffset = 0;
            rowOffset < gridSpan(siblingStyle, "row");
            rowOffset += 1
          ) {
            for (
              let columnOffset = 0;
              columnOffset < gridSpan(siblingStyle, "column");
              columnOffset += 1
            ) {
              occupied.add(`${row + rowOffset}:${column + columnOffset}`);
            }
          }
          autoSlot += 1;
        }
        const autoIndex = autoSlot;
        const column = gridLine(
          parentStyle.gridTemplateColumns,
          columnValue,
          parentStyle.gridAutoFlow.includes("column")
            ? Math.floor(autoIndex / rowCount) + 1
            : (autoIndex % columnCount) + 1,
        );
        const row = gridLine(
          parentStyle.gridTemplateRows,
          rowValue,
          parentStyle.gridAutoFlow.includes("column")
            ? (autoIndex % rowCount) + 1
            : Math.floor(autoIndex / columnCount) + 1,
        );
        const gapX = cssPixelNumber(parentStyle.columnGap || parentStyle.gap);
        const gapY = cssPixelNumber(parentStyle.rowGap || parentStyle.gap);
        const columnSizes = gridTrackPixels(
          columnTracks,
          parentContentSize(parent, "x", cache, visiting),
          gapX,
        );
        const rowSizes = gridTrackPixels(
          rowTracks,
          parentContentSize(parent, "y", cache, visiting),
          gapY,
        );
        if (column > 1) {
          x += columnTracks
            .slice(0, column - 1)
            .reduce((sum, _track, index) => sum + columnSizes[index] + gapX, 0);
        }
        if (row > 1) {
          y += rowTracks
            .slice(0, row - 1)
            .reduce((sum, _track, index) => sum + rowSizes[index] + gapY, 0);
        }
      } else if (!reversesFlexFlow) {
        const axis = isRow ? "x" : "y";
        const offset = precedingFlowExtent(
          cursor,
          parent,
          axis,
          cache,
          visiting,
        );
        if (axis === "x") x += offset;
        else y += offset;
      }
      if (style.position === "relative" || style.position === "sticky") {
        x += inlineNumber(cursor, "left");
        y += inlineNumber(cursor, "top");
      }
    }
    cursor = parent;
    if (cursor.tagName.toLowerCase() === "body") break;
  }

  return { x, y };
}

export function parsePrimitivesFromScreen(
  screen: ScreenFile,
): ParsedScreenPrimitive[] {
  const source =
    screen.codeLayerSource ??
    ({ kind: "design-file", fileId: screen.id } as const);
  const sourceKey = Object.entries(source)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${String(value)}`)
    .join("\u0000");
  const viewportKey = destinationViewportKey(screen);
  const identityEntry = primitiveParseIdentityCache.get(screen.id);
  if (
    identityEntry &&
    identityEntry.content === screen.content &&
    identityEntry.sourceKey === sourceKey &&
    identityEntry.viewportKey === viewportKey
  ) {
    return identityEntry.result;
  }

  const cacheKey = `${screen.id}:${sourceKey}:${viewportKey}:${screen.content.length}:${hashString(screen.content)}`;
  const cached = primitiveParseCache.get(cacheKey);
  if (cached) {
    rememberPrimitiveIdentity(
      screen.id,
      screen.content,
      sourceKey,
      viewportKey,
      cached,
    );
    return cached;
  }

  const result: ParsedScreenPrimitive[] = [];
  if (typeof DOMParser === "undefined" || !screen.content) {
    return result;
  }

  try {
    const doc = new DOMParser().parseFromString(screen.content, "text/html");
    destinationViewportByDocument.set(
      doc,
      destinationViewportForScreen(screen),
    );
    const layoutCache = createAuthoredLayoutCache();
    const projection = buildCodeLayerProjection(screen.content, { source });
    const projectionParentIdByNodeId = new Map(
      projection.nodes.map((node) => [node.id, node.parentId]),
    );
    const projectionIdentityByElement = new Map<
      Element,
      ScreenProjectionNodeIdentity
    >();
    const projectionParentIdByElement = new Map<Element, string>();
    const ambiguousIdentityElements = new Set<Element>();
    const domOrderByElement = new Map<Element, number>();
    const elementsByAuthoredNodeId = new Map<string, Element[]>();
    Array.from(doc.querySelectorAll("*")).forEach((element, index) => {
      domOrderByElement.set(element, index);
      const authoredNodeId = element.getAttribute("data-agent-native-node-id");
      if (!authoredNodeId) return;
      const sameId = elementsByAuthoredNodeId.get(authoredNodeId);
      if (sameId) sameId.push(element);
      else elementsByAuthoredNodeId.set(authoredNodeId, [element]);
    });
    for (const node of projection.nodes) {
      // The path ends in the node's own selector, so an id narrows the match
      // without searching the whole document for every node.
      const matches = node.selector.startsWith("[data-agent-native-node-id=")
        ? (
            elementsByAuthoredNodeId.get(
              node.dataAttributes["data-agent-native-node-id"] ?? "",
            ) ?? []
          ).filter((element) => element.matches(node.path))
        : Array.from(doc.querySelectorAll(node.path));
      if (matches.length !== 1 || !matches[0]) continue;
      const element = matches[0];
      if (projectionIdentityByElement.has(element)) {
        projectionIdentityByElement.delete(element);
        projectionParentIdByElement.delete(element);
        ambiguousIdentityElements.add(element);
        continue;
      }
      if (ambiguousIdentityElements.has(element)) continue;
      projectionIdentityByElement.set(element, {
        projection,
        nodeId: node.id,
        authoredNodeId: node.dataAttributes["data-agent-native-node-id"] ?? "",
      });
      if (node.parentId) {
        projectionParentIdByElement.set(element, node.parentId);
      }
    }
    const nodes = doc.querySelectorAll("[data-agent-native-node-id]");
    nodes.forEach((element) => {
      const nodeId = element.getAttribute("data-agent-native-node-id");
      if (!nodeId) return;
      if (hasNestedGridAncestor(element)) return;

      const htmlElement = element as HTMLElement;
      const style = htmlElement.style;
      const tag = element.tagName.toLowerCase();
      const primitiveKind = (
        element.getAttribute("data-an-primitive") || ""
      ).toLowerCase();
      const position = authoredElementPosition(element, layoutCache);
      const width = elementOuterSize(element, "x", layoutCache);
      const height = elementOuterSize(element, "y", layoutCache);
      if (width <= 0 || height <= 0) return;

      const isContainer = isPrimitiveContainer({
        tagName: tag,
        primitiveKind,
        display: style.display,
        borderRadius: style.borderRadius,
      });
      const isFlexContainer =
        style.display === "flex" || style.display === "inline-flex";
      const flexDirectionKnown =
        !isFlexContainer ||
        (!hasMatchingStylesheetValue(doc, element, "flex-direction") &&
          !hasUnresolvedInlineFlexFlow(element) &&
          flexDirectionIsSupported(style.flexDirection));
      const flexAxisKnown =
        flexDirectionKnown &&
        (!isFlexContainer || !hasUnsupportedFlexWritingMode(doc, element));
      const autoLayoutAxis = flexAxisKnown
        ? computeAutoLayoutAxis({
            display: style.display,
            flexDirection: style.flexDirection,
            flexWrap: style.flexWrap,
            gridTemplateColumns: style.gridTemplateColumns,
            gridAutoFlow: style.gridAutoFlow,
          })
        : undefined;
      const autoLayoutFlexDirection =
        isFlexContainer && flexDirectionKnown
          ? style.flexDirection.trim().toLowerCase() || "row"
          : undefined;
      const autoLayoutDirection = autoLayoutFlexDirection
        ? resolveAuthoredDirection(element, doc)
        : undefined;
      let flexPositioningKnown = !isFlexContainer;
      if (isFlexContainer && autoLayoutAxis) {
        const justifyContent = style.justifyContent.trim().toLowerCase();
        const alignItems = style.alignItems.trim().toLowerCase();
        const reverseFlow =
          (autoLayoutFlexDirection?.endsWith("-reverse") ?? false) !==
          (autoLayoutAxis === "x" && autoLayoutDirection === "rtl");
        const flowChildren = flexFlowChildren(element);
        const gap = flexMainAxisGap(element, autoLayoutAxis);
        const containerGeometryProperties = [
          "width",
          "height",
          "min-width",
          "max-width",
          "min-height",
          "max-height",
          "box-sizing",
          "padding-top",
          "padding-right",
          "padding-bottom",
          "padding-left",
          "border-top-width",
          "border-right-width",
          "border-bottom-width",
          "border-left-width",
          "gap",
          autoLayoutAxis === "x" ? "column-gap" : "row-gap",
          "align-items",
        ];
        const itemGeometryProperties = [
          "display",
          "position",
          "width",
          "height",
          "min-width",
          "max-width",
          "min-height",
          "max-height",
          "box-sizing",
          "padding-top",
          "padding-right",
          "padding-bottom",
          "padding-left",
          "border-top-width",
          "border-right-width",
          "border-bottom-width",
          "border-left-width",
          "flex-basis",
          "flex-shrink",
          "align-self",
          ...(autoLayoutAxis === "x"
            ? [
                "margin-left",
                "margin-right",
                "margin-inline",
                "margin-inline-start",
                "margin-inline-end",
              ]
            : [
                "margin-top",
                "margin-bottom",
                "margin-block",
                "margin-block-start",
                "margin-block-end",
              ]),
        ];
        const hasStylesheetGeometryOverride = (
          target: Element,
          properties: string[],
        ) =>
          properties.some((property) =>
            hasMatchingStylesheetValue(doc, target, property),
          );
        const usedMainAxisSpace =
          flowChildren.reduce(
            (used, child) =>
              used +
              elementOuterSize(child, autoLayoutAxis, layoutCache) +
              inlineNumber(
                child,
                autoLayoutAxis === "x" ? "marginLeft" : "marginTop",
              ) +
              inlineNumber(
                child,
                autoLayoutAxis === "x" ? "marginRight" : "marginBottom",
              ),
            0,
          ) +
          Math.max(0, flowChildren.length - 1) * gap;
        flexPositioningKnown =
          !hasAnonymousFlexItems(element) &&
          !hasStylesheetGeometryOverride(
            element,
            containerGeometryProperties,
          ) &&
          !hasUnknownInlineBoxGeometry(element) &&
          !hasUnknownInlineFlexSizing(element, autoLayoutAxis) &&
          mainAxisGapIsKnown(element, autoLayoutAxis) &&
          ["", "normal", "stretch", "flex-start", "start"].includes(
            alignItems,
          ) &&
          !hasMatchingStylesheetValue(doc, element, "justify-content") &&
          ["", "normal", "flex-start", "start"].includes(justifyContent) &&
          !hasMatchingStylesheetValue(doc, element, "flex-wrap") &&
          flowChildren.every((child) => flexOrder(child) === 0) &&
          flowChildren.every(
            (child) =>
              !hasStylesheetGeometryOverride(child, itemGeometryProperties) &&
              !hasUnknownInlineBoxGeometry(child) &&
              !hasUnknownInlineFlexSizing(child, autoLayoutAxis) &&
              !hasMatchingStylesheetValue(doc, child, "order") &&
              (flexGrow(child) === 0 ||
                (!reverseFlow &&
                  flexGrowIsPreciselyModeled(
                    child,
                    autoLayoutAxis,
                    parentContentSize(
                      element,
                      autoLayoutAxis,
                      layoutCache,
                      new Set(),
                    ),
                  ))) &&
              !hasMatchingStylesheetValue(doc, child, "flex-grow") &&
              !hasMatchingStylesheetValue(doc, child, "flex") &&
              !hasAutoMainAxisMargin(child, autoLayoutAxis) &&
              mainAxisMarginsAreKnown(child, autoLayoutAxis) &&
              !hasUnsupportedFlexBasis(
                child,
                parentContentSize(
                  element,
                  autoLayoutAxis,
                  layoutCache,
                  new Set(),
                ),
              ) &&
              ["", "auto", "normal", "stretch"].includes(
                (child as HTMLElement).style.alignSelf.trim().toLowerCase(),
              ) &&
              ![
                ...(autoLayoutAxis === "x"
                  ? [
                      "margin-left",
                      "margin-right",
                      "margin-inline-start",
                      "margin-inline-end",
                    ]
                  : [
                      "margin-top",
                      "margin-bottom",
                      "margin-block-start",
                      "margin-block-end",
                    ]),
              ].some((property) =>
                hasMatchingStylesheetValue(doc, child, property),
              ) &&
              !hasMatchingStylesheetValue(doc, child, "align-self"),
          ) &&
          !["wrap", "wrap-reverse"].includes(style.flexWrap.trim()) &&
          usedMainAxisSpace <=
            parentContentSize(element, autoLayoutAxis, layoutCache, new Set()) +
              0.5;
      }
      const autoLayoutOrderKnown =
        !isFlexContainer ||
        (flexAxisKnown &&
          (autoLayoutAxis === "y" || autoLayoutDirection !== undefined) &&
          flexPositioningKnown);
      const autoLayoutWrapped =
        (style.display === "flex" || style.display === "inline-flex") &&
        (style.flexWrap === "wrap" || style.flexWrap === "wrap-reverse");
      const autoLayoutGrid =
        style.display === "grid" || style.display === "inline-grid";
      const projectionIdentity = projectionIdentityByElement.get(element);
      const projectionAncestorNodeIds: string[] = [];
      const seenProjectionIds = new Set<string>();
      let projectionAncestorId = projectionParentIdByElement.get(element);
      while (
        projectionAncestorId &&
        !seenProjectionIds.has(projectionAncestorId)
      ) {
        seenProjectionIds.add(projectionAncestorId);
        projectionAncestorNodeIds.push(projectionAncestorId);
        projectionAncestorId =
          projectionParentIdByNodeId.get(projectionAncestorId);
      }
      const parsedZIndex = Number.parseInt(style.zIndex, 10);
      const stackingContextZIndices: number[] = [];
      const stackingContextOrders: number[] = [];
      let contextElement: Element | null = element;
      while (contextElement) {
        const contextStyle = (contextElement as HTMLElement).style;
        const parentDisplay = contextElement.parentElement
          ? (contextElement.parentElement as HTMLElement).style.display
          : "";
        const contextZIndex = Number.parseInt(contextStyle.zIndex, 10);
        if (createsAuthoredStackingContext(contextStyle, parentDisplay)) {
          stackingContextZIndices.unshift(
            Number.isFinite(contextZIndex) ? contextZIndex : 0,
          );
          stackingContextOrders.unshift(
            domOrderByElement.get(contextElement) ?? 0,
          );
        }
        contextElement = contextElement.parentElement;
      }
      const zIndexApplies =
        (style.position || "static") !== "static" ||
        /^(?:flex|inline-flex|grid|inline-grid)$/.test(
          element.parentElement
            ? (element.parentElement as HTMLElement).style.display
            : "",
        );

      let parentNodeId: string | undefined;
      let ancestor: Element | null = element.parentElement;
      while (ancestor && ancestor.tagName.toLowerCase() !== "body") {
        const ancestorId = ancestor.getAttribute("data-agent-native-node-id");
        if (ancestorId) {
          parentNodeId = ancestorId;
          break;
        }
        ancestor = ancestor.parentElement;
      }

      result.push({
        nodeId,
        screenId: screen.id,
        projectionIdentity,
        parentProjectionNodeId: projectionParentIdByElement.get(element),
        parentNodeId,
        ...(projectionAncestorNodeIds.length
          ? { projectionAncestorNodeIds }
          : {}),
        localLeft: position.x,
        localTop: position.y,
        localWidth: width,
        localHeight: height,
        isContainer,
        autoLayoutAxis,
        ...(autoLayoutFlexDirection ? { autoLayoutFlexDirection } : {}),
        ...(autoLayoutDirection ? { autoLayoutDirection } : {}),
        ...(isFlexContainer ? { autoLayoutOrderKnown } : {}),
        ...(autoLayoutWrapped ? { autoLayoutWrapped: true } : {}),
        ...(autoLayoutGrid ? { autoLayoutGrid: true } : {}),
        ...(Number.isFinite(parsedZIndex) && zIndexApplies
          ? { zIndex: parsedZIndex }
          : {}),
        ...(stackingContextZIndices.length ? { stackingContextZIndices } : {}),
        ...(stackingContextOrders.length ? { stackingContextOrders } : {}),
      });
    });
  } catch {
    // Malformed imported HTML simply has no discoverable canvas primitives.
  }

  if (primitiveParseCache.size >= PRIMITIVE_PARSE_CACHE_MAX) {
    const firstKey = primitiveParseCache.keys().next().value;
    if (firstKey !== undefined) primitiveParseCache.delete(firstKey);
  }
  primitiveParseCache.set(cacheKey, result);
  rememberPrimitiveIdentity(
    screen.id,
    screen.content,
    sourceKey,
    viewportKey,
    result,
  );
  return result;
}

export function primitiveLocalToBoardRect(
  localLeft: number,
  localTop: number,
  localWidth: number,
  localHeight: number,
  frameGeometry: FrameGeometry,
  metadata: { width: number; height: number },
): FrameGeometry {
  return screenLocalRectToBoardGeometry(
    {
      left: localLeft,
      top: localTop,
      width: localWidth,
      height: localHeight,
    },
    frameGeometry,
    metadata,
  );
}

export function getPrimitiveDropTargetForPoint(
  point: Point,
  draggedNodeId: string | null,
  screens: ScreenFile[],
  frameGeometryById: FrameGeometryById,
  getMetadata: (screen: ScreenFile) => { width: number; height: number },
  options: {
    identityCoordinateScreenIds?: ReadonlySet<string>;
    backgroundScreenIds?: ReadonlySet<string>;
    foregroundScreenId?: string;
  } = {},
): PrimitiveDropTarget | null {
  const toBoardRect = (
    primitive: ParsedScreenPrimitive,
    frameGeometry: FrameGeometry,
    metadata: { width: number; height: number },
  ): FrameGeometry => {
    if (options.identityCoordinateScreenIds?.has(primitive.screenId)) {
      return {
        x: primitive.localLeft,
        y: primitive.localTop,
        width: Math.max(1, primitive.localWidth),
        height: Math.max(1, primitive.localHeight),
      };
    }
    return primitiveLocalToBoardRect(
      primitive.localLeft,
      primitive.localTop,
      primitive.localWidth,
      primitive.localHeight,
      frameGeometry,
      metadata,
    );
  };

  let draggedBoardRect: FrameGeometry | null = null;
  let draggedScreenId: string | null = null;
  if (draggedNodeId) {
    outer: for (const screen of screens) {
      const frameGeometry = frameGeometryById[screen.id];
      if (!frameGeometry) continue;
      const metadata = getMetadata(screen);
      const primitives = parsePrimitivesFromScreen(screen);
      for (const primitive of primitives) {
        if (primitiveMatchesNodeId(primitive, draggedNodeId)) {
          draggedBoardRect = toBoardRect(primitive, frameGeometry, metadata);
          draggedScreenId = screen.id;
          break outer;
        }
      }
    }
  }

  const topScreen = screens
    .map((screen, index) => ({
      screen,
      index,
      geometry: frameGeometryById[screen.id],
    }))
    .filter(
      (
        entry,
      ): entry is {
        screen: ScreenFile;
        index: number;
        geometry: FrameGeometry;
      } => !!entry.geometry && geometryContainsPoint(entry.geometry, point),
    )
    .sort((a, b) => {
      const foregroundDelta =
        Number(b.screen.id === options.foregroundScreenId) -
        Number(a.screen.id === options.foregroundScreenId);
      if (foregroundDelta) return foregroundDelta;
      const backgroundDelta =
        Number(options.backgroundScreenIds?.has(a.screen.id)) -
        Number(options.backgroundScreenIds?.has(b.screen.id));
      if (backgroundDelta) return backgroundDelta;
      return (b.geometry.z ?? 0) - (a.geometry.z ?? 0) || b.index - a.index;
    })[0];

  if (!topScreen) return null;

  const metadata = getMetadata(topScreen.screen);
  const primitives = parsePrimitivesFromScreen(topScreen.screen);
  let best: PrimitiveDropTarget | null = null;
  let bestPrimitive: ParsedScreenPrimitive | null = null;
  for (const primitive of primitives) {
    if (!primitive.isContainer) continue;
    if (draggedNodeId && primitiveMatchesNodeId(primitive, draggedNodeId)) {
      continue;
    }
    const boardRect = toBoardRect(primitive, topScreen.geometry, metadata);
    if (
      draggedBoardRect &&
      (draggedBoardRect.width > boardRect.width + 1 ||
        draggedBoardRect.height > boardRect.height + 1)
    ) {
      continue;
    }
    if (
      draggedBoardRect &&
      draggedScreenId === topScreen.screen.id &&
      geometryContainsGeometry(draggedBoardRect, boardRect)
    ) {
      continue;
    }
    if (geometryContainsPoint(boardRect, point)) {
      if (
        bestPrimitive &&
        !isPrimitiveAncestor(bestPrimitive, primitive, primitives) &&
        !isPrimitiveAncestor(primitive, bestPrimitive, primitives)
      ) {
        if (compareStackingContexts(primitive, bestPrimitive) < 0) continue;
        best = {
          nodeId: primitive.nodeId,
          screenId: topScreen.screen.id,
          boardRect,
          targetIdentity: primitive.projectionIdentity,
        };
        bestPrimitive = primitive;
        continue;
      }
      if (
        bestPrimitive &&
        !isPrimitiveAncestor(bestPrimitive, primitive, primitives)
      ) {
        continue;
      }
      best = {
        nodeId: primitive.nodeId,
        screenId: topScreen.screen.id,
        boardRect,
        targetIdentity: primitive.projectionIdentity,
      };
      bestPrimitive = primitive;
    }
  }

  if (best) {
    const hitTargetIdentity = best.targetIdentity;
    const containerPrimitive = hitTargetIdentity
      ? primitives.find(
          (primitive) =>
            primitive.projectionIdentity?.nodeId === hitTargetIdentity.nodeId,
        )
      : primitives.find((primitive) => primitive.nodeId === best!.nodeId);
    if (containerPrimitive?.autoLayoutOrderKnown === false) return null;
    if (
      containerPrimitive &&
      primitives.some(
        (primitive) =>
          primitive.autoLayoutOrderKnown === false &&
          isPrimitiveAncestor(primitive, containerPrimitive, primitives),
      )
    ) {
      return null;
    }
    if (containerPrimitive?.autoLayoutAxis) {
      const localPoint = options.identityCoordinateScreenIds?.has(
        topScreen.screen.id,
      )
        ? point
        : boardPointToScreenLocalPoint(point, topScreen.geometry, metadata);
      const anchor = findAutoLayoutInsertionAnchor(
        containerPrimitive,
        primitives,
        localPoint,
        draggedNodeId,
      );
      if (anchor) {
        const anchorPrimitive = anchor.anchorProjectionNodeId
          ? primitives.find(
              (primitive) =>
                primitive.projectionIdentity?.nodeId ===
                anchor.anchorProjectionNodeId,
            )
          : primitives.find(
              (primitive) => primitive.nodeId === anchor.anchorNodeId,
            );
        if (anchorPrimitive) {
          best = {
            nodeId: containerPrimitive.nodeId,
            screenId: topScreen.screen.id,
            targetIdentity: anchorPrimitive.projectionIdentity,
            boardRect: toBoardRect(
              anchorPrimitive,
              topScreen.geometry,
              metadata,
            ),
            anchorNodeId: anchor.anchorNodeId,
            placement: anchor.placement,
            guidePlacement: anchor.guidePlacement,
            axis: containerPrimitive.autoLayoutAxis,
          };
        }
      }
    }
  }

  if (best) return best;

  const source =
    topScreen.screen.codeLayerSource ??
    ({ kind: "design-file" as const, fileId: topScreen.screen.id } as const);
  const projection = buildCodeLayerProjection(topScreen.screen.content, {
    source,
  });
  const body = projection.nodes.find((node) => node.tag === "body");
  const bodyNodeId = body?.dataAttributes["data-agent-native-node-id"];
  if (body && bodyNodeId) {
    return {
      nodeId: bodyNodeId,
      screenId: topScreen.screen.id,
      boardRect: topScreen.geometry,
      targetIdentity: {
        projection,
        nodeId: body.id,
        authoredNodeId: bodyNodeId,
      },
    };
  }

  return best;
}

export function resolveNodeScreenId(
  nodeId: string,
  screens: ScreenFile[],
): string | null {
  for (const screen of screens) {
    const primitives = parsePrimitivesFromScreen(screen);
    if (
      primitives.some((primitive) => primitiveMatchesNodeId(primitive, nodeId))
    ) {
      return screen.id;
    }
  }
  return null;
}
