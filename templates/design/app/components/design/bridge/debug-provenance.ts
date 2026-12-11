import { originalPositionFor, TraceMap } from "@jridgewell/trace-mapping";

import { itemAt } from "../../../../shared/item-at";

var PROVENANCE_NOISE_SEGMENTS: Record<string, true | undefined> = {
  node_modules: true,
  dist: true,
  build: true,
  ".next": true,
  public: true,
  ".vite": true,
};

var PROVENANCE_REACT_RUNTIME_MODULE_RE =
  /^(?:react|(?:react[-_])?jsx(?:-dev)?-runtime)(?:\.development|\.production(?:\.min)?)?\.(?:m?js|cjs)$/;
var PROVENANCE_VITE_DEPS_SEGMENT_RE = /^deps(?:_|$)/;

function isProvenanceNoisePath(
  path: string,
  localServedOutput: boolean,
): boolean {
  var segments = path.split("/");
  for (var [i, current] of segments.entries()) {
    var following = itemAt(segments, i + 1);
    if (following === undefined) break;
    if (
      PROVENANCE_VITE_DEPS_SEGMENT_RE.test(current) &&
      PROVENANCE_REACT_RUNTIME_MODULE_RE.test(following)
    ) {
      return true;
    }
  }
  for (var [j, segment] of segments.entries()) {
    if (localServedOutput && (segment === "dist" || segment === "build")) {
      continue;
    }
    if (PROVENANCE_NOISE_SEGMENTS[segment]) return true;
    if (segment === "_next" && itemAt(segments, j + 1) === "static")
      return true;
  }
  return false;
}

function resolveProvenanceFrameUrl(rawUrl: string): {
  sourceFile: string;
  servedUrl?: string;
  localServedOutput: boolean;
} | null {
  if (rawUrl.indexOf("webpack-internal:///") === 0) {
    var webpackPath = rawUrl
      .slice("webpack-internal:///".length)
      .replace(/^\.\//, "");
    return webpackPath
      ? { sourceFile: webpackPath, localServedOutput: false }
      : null;
  }
  try {
    var baseUrl =
      typeof document !== "undefined" ? document.baseURI : undefined;
    var url = baseUrl ? new URL(rawUrl, baseUrl) : new URL(rawUrl);
    var path = decodeURIComponent(url.pathname);
    var localServedOutput = path.indexOf("/@fs/") === 0;
    if (path.indexOf("/@fs/") === 0) {
      path = path.slice("/@fs".length);
    } else if (url.protocol !== "file:") {
      path = path.replace(/^\/+/, "");
    }
    return path
      ? {
          sourceFile: path,
          servedUrl: url.href,
          localServedOutput: localServedOutput,
        }
      : null;
  } catch (_error) {
    // coercion-ok: malformed stack URLs have no source location.
    return unavailableProvenanceValue();
  }
}

var PROVENANCE_STACK_FRAME_RE =
  /^\s*at\s+(?:([^\s(]+)\s+\()?([^()\s][^()]*?):(\d+):(\d+)\)?\s*$/;

function parseProvenanceStackFrame(lineText: string): {
  sourceFile: string;
  line: number;
  column: number;
  functionName?: string | undefined;
  servedUrl?: string | undefined;
  localServedOutput: boolean;
} | null {
  var match = PROVENANCE_STACK_FRAME_RE.exec(lineText);
  var rawUrl = match?.[2];
  var lineDigits = match?.[3];
  var columnDigits = match?.[4];
  if (
    !match ||
    rawUrl === undefined ||
    lineDigits === undefined ||
    columnDigits === undefined
  ) {
    return null;
  }
  var resolved = resolveProvenanceFrameUrl(rawUrl);
  if (!resolved) return null;
  if (isProvenanceNoisePath(resolved.sourceFile, resolved.localServedOutput)) {
    return null;
  }
  var line = parseInt(lineDigits, 10);
  var column = parseInt(columnDigits, 10);
  if (!isFinite(line) || !isFinite(column)) return null;
  return {
    sourceFile: resolved.sourceFile,
    line: line,
    column: column,
    functionName: match[1] || undefined,
    servedUrl: resolved.servedUrl,
    localServedOutput: resolved.localServedOutput,
  };
}

interface DebugSourceLike {
  fileName?: string;
  lineNumber: number;
  columnNumber?: number | undefined;
}

interface DebugCarrier {
  _debugSource?: DebugSourceLike | null;
  _debugStack?: { stack?: unknown } | null;
}

interface ReactFiberLike extends DebugCarrier {
  _debugInfo?: { source?: DebugSourceLike | null; stack?: unknown } | null;
  _debugOwner?: ReactFiberLike | null;
  return?: ReactFiberLike | null;
  parent?: ReactFiberLike | null;
  stateNode?: DebugCarrier | null;
  elementType?: DebugCarrier | null;
  type?: unknown;
  key?: unknown;
}

interface DebugLocation {
  sourceFile: string;
  line: number;
  column?: number | undefined;
  functionName?: string | undefined;
  structured: boolean;
  servedUrl?: string | undefined;
}

function fiberDebugLocation(fiber: ReactFiberLike): DebugLocation | null {
  var source =
    fiber._debugSource ||
    fiber._debugInfo?.source ||
    fiber.stateNode?._debugSource ||
    fiber.elementType?._debugSource;
  if (source?.fileName) {
    return {
      sourceFile: source.fileName,
      line: source.lineNumber,
      column: source.columnNumber,
      structured: true,
    };
  }
  var stack =
    fiber._debugStack?.stack ||
    fiber._debugInfo?.stack ||
    fiber.stateNode?._debugStack?.stack;
  if (!stack) return null;
  var lines = String(stack).split("\n");
  for (var lineText of lines) {
    var parsed = parseProvenanceStackFrame(lineText);
    if (parsed) {
      return {
        sourceFile: parsed.sourceFile,
        line: parsed.line,
        column: parsed.column,
        functionName: parsed.functionName,
        structured: false,
        servedUrl: parsed.servedUrl,
      };
    }
  }
  return null;
}

export type FrameworkDebugProvenance = {
  framework?:
    | "html"
    | "react"
    | "vue"
    | "svelte"
    | "angular"
    | "lwc"
    | undefined;
  sourceFile?: string | undefined;
  line?: number | undefined;
  column?: number | undefined;
  component?: string | undefined;
  ownerSourceFile?: string | undefined;
  ownerLine?: number | undefined;
  ownerColumn?: number | undefined;
  ownerComponentName?: string | undefined;
  ownerKey?: string | undefined;
  method?:
    | "data-attribute"
    | "debug-source"
    | "debug-stack"
    | "debug-stack-remapped"
    | "vue-inspector"
    | "svelte-meta"
    | undefined;
  ownerMethod?:
    | "debug-source"
    | "debug-stack"
    | "debug-stack-remapped"
    | undefined;
  unavailableReason?: "not-framework" | "no-debug-info" | undefined;
};

function parentElementOrShadowHost(
  node: Partial<Pick<Node, "parentElement" | "getRootNode">>,
): Element | null {
  if (node.parentElement) return node.parentElement;
  if (typeof node.getRootNode !== "function") return null;
  var rootNode = node.getRootNode() as Partial<ShadowRoot> | null;
  return rootNode && typeof rootNode.mode === "string" && rootNode.host
    ? rootNode.host
    : null;
}

var reactDebugProvenanceCache =
  typeof WeakMap !== "undefined"
    ? new WeakMap<Element, FrameworkDebugProvenance>()
    : null;

var REACT_FIBER_KEY_PREFIXES = [
  "__reactFiber$",
  "__reactInternalInstance$",
  "__reactInternalFiberCurrent$",
  "__reactInternalFiber$",
];

function reactFiberOf(el: Element): ReactFiberLike | null {
  var fallback: ReactFiberLike | null = null;
  for (var key of Object.getOwnPropertyNames(el)) {
    for (var prefix of REACT_FIBER_KEY_PREFIXES) {
      if (key.indexOf(prefix) === 0) {
        var fiber = (
          el as unknown as Record<string, ReactFiberLike | undefined>
        )[key];
        if (!fallback) fallback = fiber ?? null;
        if (fiber?._debugSource) return fiber;
      }
    }
  }
  return fallback;
}

function componentTypeName(type: unknown): string | undefined {
  if (!type || (typeof type !== "function" && typeof type !== "object")) {
    return undefined;
  }
  var named = type as { displayName?: string; name?: string };
  return named.displayName || named.name || undefined;
}

function enclosingComponentFiber(leaf: ReactFiberLike): ReactFiberLike | null {
  var fiber = leaf.return || leaf.parent || leaf._debugOwner;
  for (var depth = 0; fiber && depth < 12; depth += 1) {
    if (typeof fiber.type === "function") return fiber;
    fiber = fiber.return || fiber.parent || fiber._debugOwner;
  }
  return null;
}

function reactDebugProvenance(el: Element): FrameworkDebugProvenance {
  var cached = reactDebugProvenanceCache?.get(el);
  if (
    cached !== undefined &&
    (cached.method === "debug-source" ||
      cached.method === "debug-stack-remapped")
  ) {
    return cached;
  }
  var leafFiber = reactFiberOf(el);
  if (!leafFiber) return { unavailableReason: "not-framework" };

  var elementLocation = fiberDebugLocation(leafFiber);
  var componentFiber = enclosingComponentFiber(leafFiber);
  if (!elementLocation) {
    return { framework: "react", unavailableReason: "no-debug-info" };
  }

  var componentName =
    (componentFiber && componentTypeName(componentFiber.type)) ||
    elementLocation.functionName ||
    elementLocation.sourceFile.split("/").pop()?.split(".")[0] ||
    undefined;
  var provenance: FrameworkDebugProvenance = {
    framework: "react",
    sourceFile: elementLocation.sourceFile,
    line: elementLocation.line,
    column: elementLocation.column,
    component: componentName,
    method: elementLocation.structured ? "debug-source" : "debug-stack",
  };
  if (componentFiber) {
    var ownerLocation = fiberDebugLocation(componentFiber);
    if (ownerLocation) {
      provenance.ownerSourceFile = ownerLocation.sourceFile;
      provenance.ownerLine = ownerLocation.line;
      provenance.ownerColumn = ownerLocation.column;
      provenance.ownerComponentName = componentName;
      provenance.ownerMethod = ownerLocation.structured
        ? "debug-source"
        : "debug-stack";
    }
    if (typeof componentFiber.key === "string" && componentFiber.key) {
      provenance.ownerKey = componentFiber.key;
    }
  }
  reactDebugProvenanceCache?.set(el, provenance);
  return provenance;
}

export function forgetReactDebugProvenance(el: Element): void {
  reactDebugProvenanceCache?.delete(el);
}

var sourceMapPromiseCache =
  typeof Map !== "undefined" ? new Map<string, Promise<unknown>>() : null;

function unavailableProvenanceValue(): null {
  return null;
}

function isSourceMap(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { mappings?: unknown }).mappings === "string"
  );
}

function sourceMapUrlForFrame(servedUrl: string | undefined): string | null {
  if (!servedUrl) return null;
  try {
    var baseUrl =
      typeof document !== "undefined" ? document.baseURI : undefined;
    var url = baseUrl ? new URL(servedUrl, baseUrl) : new URL(servedUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.pathname = url.pathname + ".map";
    return url.href;
  } catch (_error) {
    // coercion-ok: a non-URL stack source has no fetchable source map.
    return unavailableProvenanceValue();
  }
}

function loadProvenanceSourceMap(
  servedUrl: string | undefined,
): Promise<unknown> {
  const mapUrl = sourceMapUrlForFrame(servedUrl);
  if (!mapUrl) return Promise.resolve(null);
  var cached = sourceMapPromiseCache?.get(mapUrl);
  if (cached) return cached;
  var request: Promise<unknown> = fetch(mapUrl, { credentials: "same-origin" })
    .then(function (response) {
      if (response.status === 404) return null;
      if (!response.ok) throw new Error("source map request failed");
      return response.json() as Promise<unknown>;
    })
    .then(function (map) {
      if (map === null || isSourceMap(map)) return map;
      throw new Error("source map is not usable");
    });
  request.catch(function () {
    if (sourceMapPromiseCache?.get(mapUrl) === request) {
      sourceMapPromiseCache.delete(mapUrl);
    }
  });
  sourceMapPromiseCache?.set(mapUrl, request);
  return request;
}

export function sourceFileFromSourceMap(
  source: unknown,
  mapUrl: string,
  sourceRoot: unknown,
): string | null {
  if (typeof source !== "string" || !source) return null;
  try {
    if (!(typeof sourceRoot === "string" && sourceRoot)) {
      var mapPath = decodeURIComponent(new URL(mapUrl).pathname);
      var servedModulePath = mapPath.endsWith(".map")
        ? mapPath.slice(0, -4).replace(/^\/+/, "")
        : "";
      var mappedSourcePath = decodeURIComponent(source).replace(/^\/+/, "");
      if (servedModulePath && mappedSourcePath === servedModulePath) {
        return mappedSourcePath;
      }
    }
    var base =
      typeof sourceRoot === "string" && sourceRoot
        ? new URL(sourceRoot, mapUrl)
        : new URL(".", mapUrl);
    var sourceUrl = new URL(source, base);
    return resolveProvenanceFrameUrl(sourceUrl.href)?.sourceFile || null;
  } catch (_error) {
    // coercion-ok: an invalid map source is an unavailable authored path.
    return unavailableProvenanceValue();
  }
}

var traceMapCache = new WeakMap<object, TraceMap>();

function traceMapFor(
  map: ConstructorParameters<typeof TraceMap>[0] & object,
): TraceMap {
  var cached = traceMapCache.get(map);
  if (cached) return cached;
  var traced = new TraceMap(map);
  traceMapCache.set(map, traced);
  return traced;
}

function traceMappedProvenanceLocation(
  location: DebugLocation | null,
  map: unknown,
  mapUrl: string,
): DebugLocation | null {
  if (!location || !map || typeof map !== "object") return null;
  try {
    var original = originalPositionFor(
      traceMapFor(map as ConstructorParameters<typeof TraceMap>[0] & object),
      {
        line: location.line,
        column: Math.max(0, Number(location.column || 1) - 1),
      },
    );
    if (
      typeof original.source !== "string" ||
      !Number.isFinite(original.line) ||
      !Number.isFinite(original.column)
    ) {
      return null;
    }
    var sourceFile = sourceFileFromSourceMap(
      original.source,
      mapUrl,
      (map as { sourceRoot?: unknown }).sourceRoot,
    );
    if (!sourceFile) return null;
    return {
      sourceFile: sourceFile,
      line: Number(original.line),
      column: Number(original.column) + 1,
      functionName: original.name || location.functionName,
      structured: false,
    };
  } catch (_error) {
    // coercion-ok: malformed source maps remain a transformed location.
    return unavailableProvenanceValue();
  }
}

function remapProvenanceLocation(
  location: DebugLocation | null,
): Promise<DebugLocation | null> {
  if (!location || location.structured || !location.servedUrl) {
    return Promise.resolve(null);
  }
  const mapUrl = sourceMapUrlForFrame(location.servedUrl);
  if (!mapUrl) return Promise.resolve(null);
  return loadProvenanceSourceMap(location.servedUrl).then(function (map) {
    return traceMappedProvenanceLocation(location, map, mapUrl);
  });
}

export function remapReactElementProvenance(
  el: Element,
  provenance: FrameworkDebugProvenance,
): Promise<FrameworkDebugProvenance | null> {
  if (
    provenance.framework !== "react" ||
    (!provenance.sourceFile && !provenance.ownerSourceFile)
  ) {
    return Promise.resolve(null);
  }
  var leafFiber = reactFiberOf(el);
  if (!leafFiber) return Promise.resolve(null);
  var leafLocation = fiberDebugLocation(leafFiber);
  var componentFiber = enclosingComponentFiber(leafFiber);
  var ownerLocation = componentFiber
    ? fiberDebugLocation(componentFiber)
    : null;
  return Promise.allSettled([
    provenance.method === "debug-stack"
      ? remapProvenanceLocation(leafLocation)
      : Promise.resolve(null),
    provenance.ownerMethod === "debug-stack"
      ? remapProvenanceLocation(ownerLocation)
      : Promise.resolve(null),
  ]).then(function ([leaf, owner]) {
    if (leaf.status === "rejected" && owner.status === "rejected") {
      throw leaf.reason;
    }
    const failed = leaf.status === "rejected" ? leaf : owner;
    if (failed.status === "rejected") {
      console.warn(
        "[design:bridge] React source remap partly failed",
        failed.reason,
      );
    }
    const mappedLeaf = leaf.status === "fulfilled" ? leaf.value : null;
    const mappedOwner = owner.status === "fulfilled" ? owner.value : null;
    if (!mappedLeaf && !mappedOwner) return null;
    var next = { ...provenance };
    if (mappedLeaf) {
      next.sourceFile = mappedLeaf.sourceFile;
      next.line = mappedLeaf.line;
      next.column = mappedLeaf.column;
      next.method = "debug-stack-remapped";
    }
    if (mappedOwner) {
      next.ownerSourceFile = mappedOwner.sourceFile;
      next.ownerLine = mappedOwner.line;
      next.ownerColumn = mappedOwner.column;
      next.ownerMethod = "debug-stack-remapped";
    }
    reactDebugProvenanceCache?.set(el, next);
    return next;
  });
}

function parseFrameworkDataLoc(
  value: string,
): { sourceFile: string; line: number; column?: number | undefined } | null {
  var lastColon = value.lastIndexOf(":");
  if (lastColon < 0) return null;
  var lastPart = value.slice(lastColon + 1);
  if (!/^\d+$/.test(lastPart)) return null;
  var beforeLast = value.slice(0, lastColon);
  var previousColon = beforeLast.lastIndexOf(":");
  var previousPart =
    previousColon >= 0 ? beforeLast.slice(previousColon + 1) : "";
  var hasColumn = /^\d+$/.test(previousPart);
  var sourceFile = (
    hasColumn ? beforeLast.slice(0, previousColon) : beforeLast
  ).trim();
  var line = parseInt(hasColumn ? previousPart : lastPart, 10);
  var column = hasColumn ? parseInt(lastPart, 10) : undefined;
  if (!sourceFile || !isFinite(line)) return null;
  if (column !== undefined && !isFinite(column)) return null;
  return { sourceFile: sourceFile, line: line, column: column };
}

interface VueComponentType {
  name?: string;
  __name?: string;
  displayName?: string;
}

interface VueHost {
  __vnode?: {
    props?: { __v_inspector?: unknown } | null;
    type?: VueComponentType | null;
  } | null;
  __vueParentComponent?: { type?: VueComponentType | null } | null;
}

function vueDebugProvenance(el: Element): FrameworkDebugProvenance | null {
  var node: Element | null = el;
  var sawVue = false;
  for (var depth = 0; node && depth < 8; depth += 1) {
    var host = node as Element & VueHost;
    var vnode = host.__vnode;
    var component = host.__vueParentComponent;
    if (vnode || component) sawVue = true;
    var inspectorValue = vnode?.props?.__v_inspector;
    var inspector = typeof inspectorValue === "string" ? inspectorValue : null;
    if (inspector) {
      var parsed = parseFrameworkDataLoc(inspector);
      if (parsed) {
        var componentType = component?.type || vnode?.type;
        return {
          framework: "vue",
          sourceFile: parsed.sourceFile,
          line: parsed.line,
          column: parsed.column,
          component:
            componentType?.name ||
            componentType?.__name ||
            componentType?.displayName,
          method: "vue-inspector",
        };
      }
    }
    node = parentElementOrShadowHost(node);
  }
  return sawVue
    ? { framework: "vue", unavailableReason: "no-debug-info" }
    : null;
}

interface SvelteHost {
  __svelte_meta?: {
    loc?: {
      file?: string;
      filename?: string;
      line?: unknown;
      column?: unknown;
    } | null;
    component?: unknown;
    name?: unknown;
  } | null;
}

function svelteDebugProvenance(el: Element): FrameworkDebugProvenance | null {
  var node: Element | null = el;
  var sawSvelte = false;
  for (var depth = 0; node && depth < 8; depth += 1) {
    var meta = (node as Element & SvelteHost).__svelte_meta;
    if (meta) sawSvelte = true;
    var loc = meta?.loc;
    var sourceFile = loc && (loc.file || loc.filename);
    var line = loc ? Number(loc.line) : NaN;
    var column = loc ? Number(loc.column) : NaN;
    if (sourceFile && isFinite(line)) {
      return {
        framework: "svelte",
        sourceFile: String(sourceFile),
        line: line,
        column: isFinite(column) ? column : undefined,
        component:
          typeof meta?.component === "string"
            ? meta.component
            : typeof meta?.name === "string"
              ? meta.name
              : undefined,
        method: "svelte-meta",
      };
    }
    node = parentElementOrShadowHost(node);
  }
  return sawSvelte
    ? { framework: "svelte", unavailableReason: "no-debug-info" }
    : null;
}

function knownUnlocatedFramework(el: Element): FrameworkDebugProvenance | null {
  var node: Partial<Element> | null = el;
  for (var depth = 0; node && depth < 8; depth += 1) {
    if (node.hasAttribute && node.attributes) {
      var attributes = Array.from(node.attributes);
      if (
        node.hasAttribute("ng-version") ||
        attributes.some(function (attribute) {
          return /^_ng(?:content|host)-/i.test(attribute.name);
        })
      ) {
        return { framework: "angular", unavailableReason: "no-debug-info" };
      }
      if (
        (node.tagName ?? "").toLowerCase().indexOf("lightning-") === 0 ||
        attributes.some(function (attribute) {
          return /^lwc-[a-z0-9]+(?:-host)?$/i.test(attribute.name);
        })
      ) {
        return { framework: "lwc", unavailableReason: "no-debug-info" };
      }
    }
    node = parentElementOrShadowHost(node);
  }
  return null;
}

export function frameworkDebugProvenance(
  el: Element,
): FrameworkDebugProvenance {
  var react = reactDebugProvenance(el);
  if (react.sourceFile || react.unavailableReason === "no-debug-info") {
    return react;
  }
  var vue = vueDebugProvenance(el);
  if (vue) return vue;
  var svelte = svelteDebugProvenance(el);
  if (svelte) return svelte;
  var knownUnlocated = knownUnlocatedFramework(el);
  if (knownUnlocated) return knownUnlocated;
  return { unavailableReason: "not-framework" };
}

function explicitDebugProvenance(el: Element): FrameworkDebugProvenance | null {
  var node: Partial<Element> | null = el;
  var sourceNode: Element | null = null;
  for (var depth = 0; node && depth < 8; depth += 1) {
    if (
      node.getAttribute &&
      (node.getAttribute("data-source-file") || node.getAttribute("data-loc"))
    ) {
      sourceNode = node as Element;
      break;
    }
    node = parentElementOrShadowHost(node);
  }
  if (!sourceNode) return null;

  var sourceFile = sourceNode.getAttribute("data-source-file");
  var lineText = sourceNode.getAttribute("data-source-line");
  var columnText = sourceNode.getAttribute("data-source-column");
  var dataLoc = sourceNode.getAttribute("data-loc");
  if (!sourceFile && dataLoc) {
    var parsed = parseFrameworkDataLoc(dataLoc);
    if (parsed) {
      sourceFile = parsed.sourceFile;
      lineText = String(parsed.line);
      columnText = parsed.column !== undefined ? String(parsed.column) : null;
    }
  }
  if (!sourceFile) return null;

  var line = lineText ? parseInt(lineText, 10) : undefined;
  var column = columnText ? parseInt(columnText, 10) : undefined;
  var declaredFramework = sourceNode.getAttribute("data-source-framework");
  var declaredMethod = sourceNode.getAttribute("data-source-method");
  return {
    framework:
      declaredFramework === "react" ||
      declaredFramework === "vue" ||
      declaredFramework === "svelte" ||
      declaredFramework === "angular" ||
      declaredFramework === "lwc" ||
      declaredFramework === "html"
        ? declaredFramework
        : "html",
    sourceFile: sourceFile,
    line: line !== undefined && isFinite(line) ? line : undefined,
    column: column !== undefined && isFinite(column) ? column : undefined,
    component: sourceNode.getAttribute("data-component-name") || undefined,
    method:
      declaredMethod === "debug-source" ||
      declaredMethod === "debug-stack" ||
      declaredMethod === "debug-stack-remapped" ||
      declaredMethod === "vue-inspector" ||
      declaredMethod === "svelte-meta"
        ? declaredMethod
        : "data-attribute",
  };
}

export function elementDebugProvenance(el: Element): FrameworkDebugProvenance {
  var framework = frameworkDebugProvenance(el);
  var explicit = explicitDebugProvenance(el);
  if (!explicit) return framework;

  explicit.framework =
    explicit.framework === "html" && framework.framework
      ? framework.framework
      : explicit.framework;
  explicit.ownerSourceFile = framework.ownerSourceFile;
  explicit.ownerLine = framework.ownerLine;
  explicit.ownerColumn = framework.ownerColumn;
  explicit.ownerComponentName = framework.ownerComponentName;
  explicit.ownerMethod = framework.ownerMethod;
  explicit.ownerKey = framework.ownerKey;
  return explicit;
}
