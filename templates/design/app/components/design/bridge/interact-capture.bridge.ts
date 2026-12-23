import type {
  CapturedElement,
  FrameLocation,
  SourceAnchor,
} from "../../../../shared/app-frames";
import { itemAt } from "../../../../shared/item-at";
import type { LivePatch, LivePatchState } from "../../../../shared/live-patch";
import {
  buildSourceEquivalentSelector,
  resolveSourceEquivalentSelectorResult,
} from "../../../../shared/source-equivalent-selector";
import {
  parseRawModule,
  TEXT_FROM_DATA_ATTRIBUTE,
  textInSource,
} from "./data-bound-text";
import {
  elementDebugProvenance,
  forgetReactDebugProvenance,
  remapReactElementProvenance,
  type FrameworkDebugProvenance,
} from "./debug-provenance";
import {
  serializeRuntimeLayerSnapshot,
  type RuntimeLayerSnapshot,
} from "./runtime-layer-snapshot";
import { inlineRuntimeSnapshotResources } from "./runtime-snapshot-resources";

(function () {
  if ((window as { __anInteractCapture?: unknown }).__anInteractCapture) return;
  (window as { __anInteractCapture?: unknown }).__anInteractCapture = true;

  var SELECT = "agent-native:interact-select";
  var MARK = "agent-native:interact-mark";
  var CAPTURE = "agent-native:interact-capture";
  var READY = "agent-native:interact-capture-ready";
  var PING = "agent-native:interact-capture-ping";
  var PICK = "agent-native:interact-pick";
  var ALT_STATE = "agent-native:alt-state";
  var LIVE_CONTEXTMENU = "agent-native:live-contextmenu";
  var MARK_RECT = "agent-native:interact-mark-rect";
  var CANCEL = "agent-native:interact-select-cancel";
  var CAPTURE_RESULT = "agent-native:interact-capture-result";
  var REVIEW_WATCH = "agent-native:interact-review-watch";
  var PIN_STYLE = "agent-native:interact-pin-style";
  var PIN_TEXT = "agent-native:interact-pin-text";
  var PIN_TEXT_RESULT = "agent-native:interact-pin-text-result";
  var PIN_CLEAR = "agent-native:interact-pin-clear";
  var PIN_FOCUS = "agent-native:interact-pin-focus";
  var PIN_RECTS = "agent-native:interact-pin-rects";
  var MARK_STYLE = "agent-native:interact-mark-style";
  var LIVE_PATCH_SET = "agent-native:live-patch-set";
  var LIVE_PATCH_RESULT = "agent-native:live-patch-result";
  var PATCH_ATTRIBUTE = "data-an-patch";
  var LIVE_PATCH_SHEET = "data-an-live-patch-sheet";
  var PIN_STYLE_PROPERTIES = [
    "fontFamily",
    "fontWeight",
    "fontSize",
    "textAlign",
    "color",
    "lineHeight",
    "letterSpacing",
    "backgroundColor",
    "borderRadius",
    "gap",
  ];
  var NODE_ID_ATTRIBUTE = "data-agent-native-node-id";
  var CAPTURE_ROOT = "data-agent-native-capture-root";
  var OVERLAY = "data-agent-native-interact-capture-overlay";
  var MAX_CHAIN = 64;
  var INLINE_RESOURCE_BUDGET_BYTES = 5_000_000;
  var SOURCE_MAP_WAIT_MS = 3_000;
  var PAGE_SETTLE_WAIT_MS = 8_000;
  var STATE_PARAM = "an-state";

  var selecting = false;
  var altPickOn = false;
  var altHeld = false;
  var capturing = false;
  var hoverBox: HTMLElement | null = null;
  var markBox: HTMLElement | null = null;
  var chain: Element[] = [];
  var marked: Element | null = null;
  var reviewWatching = false;
  var reviewLayoutFrame = 0;
  var reviewObserver: MutationObserver | null = null;
  var pins = new Map<
    string,
    { el: Element; styles: Record<string, string>; text: string | null }
  >();
  var pinRectsFrame = 0;
  var pinObserver: MutationObserver | null = null;
  var editing: { pin: string; el: HTMLElement; before: string } | null = null;
  var livePatches: LivePatch[] = [];
  var livePatchCounts = "";
  var livePatchRun = 0;
  var livePatchFrame = 0;
  var livePatchMarked: { el: Element; state: LivePatchState }[] = [];
  var livePatchMarkLayer: HTMLElement | null = null;
  var livePatchStyleElement = document.createElement("style");
  livePatchStyleElement.setAttribute(LIVE_PATCH_SHEET, "");
  document.head.appendChild(livePatchStyleElement);
  var livePatchSheet = livePatchStyleElement.sheet as CSSStyleSheet;

  function post(message: Record<string, unknown>): void {
    window.parent.postMessage(message, "*");
  }

  function postReady(): void {
    post({ type: READY, route: location.pathname + location.search });
  }

  function rectOf(el: Element) {
    var rect = el.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
  }

  function box(kind: "hover" | "mark"): HTMLElement {
    var el = document.createElement("div");
    el.setAttribute(OVERLAY, kind);
    el.setAttribute("aria-hidden", "true");
    var style = el.style;
    style.position = "fixed";
    style.pointerEvents = "none";
    style.zIndex = "2147483647";
    style.boxSizing = "border-box";
    style.border =
      kind === "mark" ? "2px solid Highlight" : "1px solid Highlight";
    style.display = "none";
    document.documentElement.appendChild(el);
    return el;
  }

  function place(el: HTMLElement | null, target: Element | null): void {
    if (!el) return;
    if (!target || !target.isConnected) {
      el.style.display = "none";
      return;
    }
    var rect = target.getBoundingClientRect();
    el.style.display = "block";
    el.style.left = rect.left + "px";
    el.style.top = rect.top + "px";
    el.style.width = rect.width + "px";
    el.style.height = rect.height + "px";
  }

  function isOverlay(el: Element): boolean {
    return Boolean(el.closest("[" + OVERLAY + "]"));
  }

  function isBridgeOwned(el: Element): boolean {
    return isOverlay(el) || el === livePatchStyleElement;
  }

  function positionalChildren(parent: Element): Element[] {
    return Array.from(parent.children).filter(function (child) {
      return !isBridgeOwned(child);
    });
  }

  function pickTarget(event: Event): Element | null {
    var target = event.target;
    if (!(target instanceof Element)) return null;
    if (isOverlay(target)) return null;
    if (target === document.documentElement || target === document.body) {
      return null;
    }
    return target;
  }

  function onPointerMove(event: PointerEvent): void {
    place(hoverBox, pickTarget(event));
  }

  function swallow(event: Event): void {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function syncHover(): void {
    var wanted = selecting || altHeld;
    if (wanted && !hoverBox) {
      hoverBox = box("hover");
      window.addEventListener("pointermove", onPointerMove, true);
    } else if (!wanted && hoverBox) {
      window.removeEventListener("pointermove", onPointerMove, true);
      hoverBox.remove();
      hoverBox = null;
    }
  }

  function setAltHeld(down: boolean): void {
    altHeld = down;
    syncHover();
  }

  function onAltKey(event: KeyboardEvent): void {
    if (!altPickOn || event.key !== "Alt") return;
    setAltHeld(event.type === "keydown");
  }

  function onAltPointer(event: Event): void {
    if (selecting || (altPickOn && (event as MouseEvent).altKey))
      swallow(event);
  }

  function onClick(event: MouseEvent): void {
    var alt = altPickOn && event.altKey;
    if (!selecting && !alt) return;
    swallow(event);
    var target = pickTarget(event);
    if (!target) return;
    pickElement(target, alt ? "alt" : "select");
  }

  function onContextMenu(event: MouseEvent): void {
    if (!altPickOn || event.shiftKey) return;
    swallow(event);
    var target = pickTarget(event);
    if (!target) return;
    post({
      type: LIVE_CONTEXTMENU,
      x: event.clientX,
      y: event.clientY,
      chain: chainPayload(chainFrom(target)),
      route: frameLocation().route,
    });
  }

  function chainFrom(target: Element): Element[] {
    var nodes: Element[] = [];
    for (
      var node: Element | null = target;
      node &&
      node !== document.body &&
      node !== document.documentElement &&
      nodes.length < MAX_CHAIN;
      node = node.parentElement
    ) {
      nodes.push(node);
    }
    return nodes;
  }

  function chainPayload(nodes: Element[]) {
    return nodes.map(function (el) {
      return {
        sourceId: nodeIdFor(el),
        selector: buildSourceEquivalentSelector(el),
        tag: el.tagName.toLowerCase(),
        rect: rectOf(el),
      };
    });
  }

  function pickElement(target: Element, via: "alt" | "select"): void {
    chain = chainFrom(target);
    setMark(0);
    post({
      type: PICK,
      via: via,
      chain: chainPayload(chain),
      route: frameLocation().route,
    });
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (editing) {
      if (event.key === "Escape") {
        swallow(event);
        editing.el.textContent = editing.before;
        finishTextEdit(false);
      } else if (event.key === "Enter" && !event.shiftKey) {
        swallow(event);
        finishTextEdit(true);
      }
      return;
    }
    if (event.key !== "Escape") return;
    swallow(event);
    stopSelecting();
    post({ type: CANCEL });
  }

  var POINTER_EVENTS = [
    "pointerdown",
    "pointerup",
    "mousedown",
    "mouseup",
    "dblclick",
    "auxclick",
  ];

  function onViewportChange(): void {
    place(markBox, marked);
    var index = marked ? chain.indexOf(marked) : -1;
    if (marked && index >= 0) {
      post({ type: MARK_RECT, index: index, rect: rectOf(marked) });
    }
  }

  function setMark(index: number): void {
    var next = chain.at(index);
    if (!next) return;
    if (!marked) {
      window.addEventListener("scroll", onViewportChange, {
        capture: true,
        passive: true,
      });
      window.addEventListener("resize", onViewportChange, { passive: true });
    }
    marked = next;
    markBox = markBox ?? box("mark");
    onViewportChange();
    postMarkStyle();
  }

  function kebab(property: string): string {
    return property.replace(/[A-Z]/g, function (letter) {
      return "-" + letter.toLowerCase();
    });
  }

  function leafText(el: Element): string | null {
    if (el.children.length > 0) return null;
    var text = el.textContent;
    return text.trim() ? text : null;
  }

  function postMarkStyle(): void {
    if (!marked) return;
    var computed = window.getComputedStyle(marked);
    var styles: Record<string, string> = {};
    PIN_STYLE_PROPERTIES.forEach(function (property) {
      styles[property] = computed.getPropertyValue(kebab(property));
    });
    var display = computed.display;
    post({
      type: MARK_STYLE,
      styles: styles,
      text: leafText(marked),
      layout: /grid/.test(display)
        ? "grid"
        : /flex/.test(display)
          ? "flex"
          : "block",
    });
  }

  function pinElement(pin: string, selector: unknown): Element | null {
    var bound = pins.get(pin);
    if (bound && bound.el.isConnected) return bound.el;
    if (typeof selector === "string" && selector) {
      var found: Element | null = null;
      try {
        found = document.querySelector(selector);
      } catch {
        found = null;
      }
      if (found) return found;
    }
    return bound ? null : marked;
  }

  function bindPin(pin: string, el: Element) {
    var entry = pins.get(pin);
    if (!entry || entry.el !== el) {
      entry = { el: el, styles: {}, text: null };
      pins.set(pin, entry);
      watchPins();
    }
    return entry;
  }

  function applyPinStyle(
    pin: string,
    selector: unknown,
    styles: unknown,
  ): void {
    if (typeof pin !== "string" || !styles || typeof styles !== "object")
      return;
    var found = pinElement(pin, selector);
    if (!(found instanceof HTMLElement)) return;
    var el: HTMLElement = found;
    var entry = bindPin(pin, el);
    Object.entries(styles as Record<string, unknown>).forEach(function ([
      property,
      value,
    ]) {
      if (PIN_STYLE_PROPERTIES.indexOf(property) === -1) return;
      var name = kebab(property);
      if (!(property in entry.styles)) {
        entry.styles[property] = el.style.getPropertyValue(name);
      }
      if (typeof value === "string" && value) {
        el.style.setProperty(name, value);
      } else {
        el.style.setProperty(name, entry.styles[property] ?? "");
      }
    });
    if (el === marked) postMarkStyle();
    schedulePinRects();
  }

  function startTextEdit(pin: unknown, selector: unknown): void {
    if (typeof pin !== "string" || editing) return;
    var el = pinElement(pin, selector);
    if (!(el instanceof HTMLElement) || leafText(el) === null) return;
    var entry = bindPin(pin, el);
    if (entry.text === null) entry.text = el.textContent;
    editing = { pin: pin, el: el, before: el.textContent };
    el.setAttribute("contenteditable", "plaintext-only");
    el.addEventListener("blur", onEditBlur);
    el.focus();
    var range = document.createRange();
    range.selectNodeContents(el);
    var selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }

  function onEditBlur(): void {
    finishTextEdit(true);
  }

  function finishTextEdit(commit: boolean): void {
    var current = editing;
    if (!current) return;
    editing = null;
    current.el.removeEventListener("blur", onEditBlur);
    current.el.removeAttribute("contenteditable");
    window.getSelection()?.removeAllRanges();
    if (commit) {
      post({
        type: PIN_TEXT_RESULT,
        pin: current.pin,
        text: current.el.textContent,
      });
    }
    if (current.el === marked) postMarkStyle();
    schedulePinRects();
  }

  function clearPins(ids: unknown): void {
    var wanted = Array.isArray(ids) ? ids : Array.from(pins.keys());
    wanted.forEach(function (id) {
      var entry = typeof id === "string" ? pins.get(id) : undefined;
      if (!entry) return;
      if (entry.el instanceof HTMLElement) {
        var el = entry.el;
        Object.entries(entry.styles).forEach(function ([property, before]) {
          if (before) el.style.setProperty(kebab(property), before);
          else el.style.removeProperty(kebab(property));
        });
        if (!el.getAttribute("style")) el.removeAttribute("style");
        if (entry.text !== null) el.textContent = entry.text;
      }
      pins.delete(id as string);
    });
    if (marked) postMarkStyle();
    watchPins();
    schedulePinRects();
  }

  function focusPin(pin: unknown, selector: unknown): void {
    if (typeof pin !== "string") return;
    var el = pinElement(pin, selector);
    if (!el) return;
    el.scrollIntoView({ block: "center", inline: "nearest" });
    pickElement(el, "select");
  }

  function schedulePinRects(): void {
    if (pinRectsFrame) return;
    pinRectsFrame = window.requestAnimationFrame(function () {
      pinRectsFrame = 0;
      var rects: Record<string, unknown> = {};
      pins.forEach(function (entry, id) {
        rects[id] = entry.el.isConnected ? rectOf(entry.el) : null;
      });
      post({ type: PIN_RECTS, rects: rects });
    });
  }

  function watchPins(): void {
    var active = pins.size > 0;
    if (active === Boolean(pinObserver)) return;
    if (active) {
      window.addEventListener("scroll", schedulePinRects, {
        capture: true,
        passive: true,
      });
      window.addEventListener("resize", schedulePinRects, { passive: true });
      pinObserver =
        typeof MutationObserver === "function"
          ? new MutationObserver(schedulePinRects)
          : null;
      pinObserver?.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
      });
      return;
    }
    window.removeEventListener("scroll", schedulePinRects, { capture: true });
    window.removeEventListener("resize", schedulePinRects);
    pinObserver?.disconnect();
    pinObserver = null;
  }

  function clearMark(): void {
    if (marked) {
      window.removeEventListener("scroll", onViewportChange, {
        capture: true,
      });
      window.removeEventListener("resize", onViewportChange);
    }
    marked = null;
    chain = [];
    markBox?.remove();
    markBox = null;
  }

  function startSelecting(): void {
    if (selecting) return;
    selecting = true;
    window.addEventListener("keydown", onKeyDown, true);
    syncHover();
  }

  function stopSelecting(): void {
    if (selecting) {
      finishTextEdit(true);
      selecting = false;
      window.removeEventListener("keydown", onKeyDown, true);
      syncHover();
    }
    clearMark();
  }

  window.addEventListener("click", onClick, true);
  window.addEventListener("contextmenu", onContextMenu, true);
  POINTER_EVENTS.forEach(function (type) {
    window.addEventListener(type, onAltPointer, true);
  });
  window.addEventListener("keydown", onAltKey, true);
  window.addEventListener("keyup", onAltKey, true);
  window.addEventListener("blur", function () {
    setAltHeld(false);
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) setAltHeld(false);
  });

  function structuralPath(el: Element): string {
    var parts: string[] = [];
    for (
      var node: Element | null = el;
      node && node !== document.documentElement;
      node = node.parentElement
    ) {
      var parent: Element | null = node.parentElement;
      var position = parent ? positionalChildren(parent).indexOf(node) : 0;
      parts.unshift(node.tagName.toLowerCase() + ":" + position);
    }
    return parts.join(">");
  }

  function hash(value: string): string {
    var result = 0x811c9dc5;
    for (var index = 0; index < value.length; index += 1) {
      result ^= value.charCodeAt(index);
      result = Math.imul(result, 0x01000193);
    }
    return (result >>> 0).toString(36);
  }

  function nodeIdFor(el: Element): string {
    return (
      el.getAttribute(NODE_ID_ATTRIBUTE)?.trim() ||
      "capture-" + hash(structuralPath(el))
    );
  }

  function clipsOverflow(el: Element | null): boolean {
    if (!el) return false;
    var overflowY = window.getComputedStyle(el).overflowY;
    return overflowY === "hidden" || overflowY === "clip";
  }

  function documentScrollHeight(): number {
    var root = document.documentElement;
    var body = document.body;
    var rootVisible = window.getComputedStyle(root).overflowY === "visible";
    var documentClipped =
      clipsOverflow(root) || (rootVisible && clipsOverflow(body));
    var height = documentClipped
      ? window.innerHeight
      : Math.max(
          window.innerHeight,
          root.scrollHeight,
          rootVisible ? body.scrollHeight : 0,
        );
    // A 100vh app shell scrolls inside a container, so the page is as tall
    // as that container's scroll distance past the viewport.
    if (height === window.innerHeight) {
      var hidden = 0;
      body.querySelectorAll("*").forEach(function (el) {
        var overflowY = window.getComputedStyle(el).overflowY;
        if (overflowY === "auto" || overflowY === "scroll") {
          hidden = Math.max(hidden, el.scrollHeight - el.clientHeight);
        }
      });
      height += hidden;
    }
    return height;
  }

  function boxOf(el: Element | null) {
    return el ? rectOf(el) : undefined;
  }

  function postReviewReply(message: Record<string, unknown>): void {
    post({
      ...message,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    });
  }

  function scheduleReviewLayout(): void {
    if (reviewLayoutFrame) return;
    reviewLayoutFrame = window.requestAnimationFrame(function () {
      reviewLayoutFrame = 0;
      post({ type: "agent-native:review-layout" });
    });
  }

  function setReviewWatch(active: boolean): void {
    if (active === reviewWatching) return;
    reviewWatching = active;
    if (active) {
      window.addEventListener("scroll", scheduleReviewLayout, {
        capture: true,
        passive: true,
      });
      window.addEventListener("resize", scheduleReviewLayout, {
        passive: true,
      });
      if (typeof MutationObserver === "function") {
        reviewObserver = new MutationObserver(scheduleReviewLayout);
        reviewObserver.observe(document.body, {
          childList: true,
          subtree: true,
        });
      }
      scheduleReviewLayout();
      return;
    }
    window.removeEventListener("scroll", scheduleReviewLayout, {
      capture: true,
    });
    window.removeEventListener("resize", scheduleReviewLayout);
    reviewObserver?.disconnect();
    reviewObserver = null;
    if (reviewLayoutFrame) window.cancelAnimationFrame(reviewLayoutFrame);
    reviewLayoutFrame = 0;
  }

  function reviewAnchorAt(x: number, y: number): Element | null {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    var hit = document.elementFromPoint(x, y);
    if (
      !hit ||
      isOverlay(hit) ||
      hit === document.body ||
      hit === document.documentElement
    ) {
      return null;
    }
    for (
      var node: Element | null = hit;
      node && node !== document.body && node !== document.documentElement;
      node = node.parentElement
    ) {
      if (node.getAttribute(NODE_ID_ATTRIBUTE)?.trim()) return node;
    }
    return hit;
  }

  function reviewElementsById(nodeIds: string[]): Record<string, Element> {
    var wanted = new Set(nodeIds);
    var found: Record<string, Element> = {};
    var repeated = new Set<string>();
    function visit(el: Element, path: string): void {
      var explicit = el.getAttribute(NODE_ID_ATTRIBUTE)?.trim();
      var id = explicit || "capture-" + hash(path);
      if (wanted.has(id) && !isOverlay(el)) {
        if (id in found) repeated.add(id);
        else found[id] = el;
      }
      positionalChildren(el).forEach(function (child, index) {
        visit(child, path + ">" + child.tagName.toLowerCase() + ":" + index);
      });
    }
    visit(document.body, structuralPath(document.body));
    repeated.forEach(function (id) {
      delete found[id];
    });
    return found;
  }

  async function locatedElements(): Promise<Record<string, CapturedElement>> {
    var sources = new Map<string, Element>();
    document.body.querySelectorAll("*").forEach(function (el, index) {
      if (!isOverlay(el)) sources.set(String(index), el);
    });
    var found = await codeLocations(sources);
    var byNode = new Map<string, CapturedElement>();
    Object.entries(found).forEach(function ([index, entry]) {
      var el = sources.get(index);
      if (!el) return;
      var nodeId = nodeIdFor(el);
      var seen = byNode.get(nodeId);
      byNode.set(
        nodeId,
        seen ? { ...seen, copies: (seen.copies ?? 1) + 1 } : entry,
      );
    });
    return Object.fromEntries(byNode);
  }

  function answerReview(data: Record<string, unknown>): void {
    var correlationId = data.correlationId;
    if (typeof correlationId !== "string" || !correlationId) return;
    if (data.type === "agent-native:review-anchor-at-point") {
      var anchor = reviewAnchorAt(Number(data.x), Number(data.y));
      var selector = anchor ? buildSourceEquivalentSelector(anchor) : "";
      var reply = {
        type: "agent-native:review-anchor-at-point-result",
        correlationId: correlationId,
        nodeId: anchor ? nodeIdFor(anchor) : undefined,
        hitSelector: selector || undefined,
        tagName: anchor ? anchor.tagName.toLowerCase() : undefined,
        rect: boxOf(anchor),
      };
      if (!anchor || data.withSourceAnchor !== true) {
        postReviewReply(reply);
        return;
      }
      void codeLocations(new Map([["pin", anchor]])).then(function (found) {
        var located = itemAt(Object.values(found), 0);
        postReviewReply(
          located ? { ...reply, sourceAnchor: located.anchor } : reply,
        );
      });
      return;
    }
    if (data.type === "agent-native:review-selector-rects") {
      if (typeof data.selector !== "string") return;
      var resolution = resolveSourceEquivalentSelectorResult(
        document,
        data.selector,
      );
      var element =
        resolution.status === "matched" && resolution.element !== document.body
          ? resolution.element
          : null;
      postReviewReply({
        type: "agent-native:review-selector-rects-result",
        correlationId: correlationId,
        selectorStatus: resolution.status,
        rect: boxOf(element),
      });
      return;
    }
    if (data.type === "agent-native:review-source-elements") {
      void locatedElements().then(function (elements) {
        postReviewReply({
          type: "agent-native:review-source-elements-result",
          correlationId: correlationId,
          elements: elements,
        });
      });
      return;
    }
    if (data.type === "agent-native:review-node-rects") {
      if (!Array.isArray(data.nodeIds)) return;
      var nodeIds = data.nodeIds
        .filter(function (value): value is string {
          return typeof value === "string" && value.length > 0;
        })
        .slice(0, 500);
      var elements = reviewElementsById(nodeIds);
      var rects: Record<string, ReturnType<typeof rectOf>> = {};
      Object.keys(elements).forEach(function (id) {
        rects[id] = rectOf(elements[id]);
      });
      postReviewReply({
        type: "agent-native:review-node-rects-result",
        correlationId: correlationId,
        rects: rects,
      });
      return;
    }
    if (data.type === "agent-native:review-focus") {
      if (typeof data.nodeId !== "string" || !data.nodeId) return;
      var focusable = reviewElementsById([data.nodeId]);
      var focused = data.nodeId in focusable;
      if (focused) {
        focusable[data.nodeId].scrollIntoView({
          block: "center",
          inline: "center",
        });
      }
      post({
        type: "agent-native:review-focus-result",
        correlationId: correlationId,
        focused: focused,
      });
    }
  }

  function captureFailure(requestId: number, reason: string): void {
    post({ type: CAPTURE_RESULT, requestId, ok: false, reason: reason });
  }

  function anchorOf(provenance: FrameworkDebugProvenance): SourceAnchor | null {
    return provenance.sourceFile && provenance.line
      ? {
          file: provenance.sourceFile,
          line: provenance.line,
          column: provenance.column ?? 0,
        }
      : null;
  }

  async function codeLocations(
    sources: Map<string, Element>,
    unavailable?: Set<string>,
  ): Promise<Record<string, CapturedElement>> {
    var found: Record<string, CapturedElement> = {};
    var remaps: Promise<void>[] = [];
    var settled = false;
    var pending = new Set<string>();
    sources.forEach(function (el, nodeId) {
      forgetReactDebugProvenance(el);
      var provenance = elementDebugProvenance(el);
      if (provenance.method !== "debug-stack") {
        var anchor = anchorOf(provenance);
        if (anchor) found[nodeId] = { anchor: anchor };
        return;
      }
      pending.add(nodeId);
      remaps.push(
        remapReactElementProvenance(el, provenance).then(
          function (mapped) {
            pending.delete(nodeId);
            var remapped =
              mapped?.method === "debug-stack-remapped"
                ? anchorOf(mapped)
                : null;
            if (settled) scheduleLivePatchApply();
            else if (remapped) found[nodeId] = { anchor: remapped };
          },
          function () {
            pending.delete(nodeId);
            if (!settled) unavailable?.add(nodeId);
          },
        ),
      );
    });
    await Promise.race([
      Promise.all(remaps),
      new Promise(function (resolve) {
        setTimeout(resolve, SOURCE_MAP_WAIT_MS);
      }),
    ]);
    settled = true;
    pending.forEach(function (nodeId) {
      unavailable?.add(nodeId);
    });
    return found;
  }

  function tokenRefs(
    declarations: CSSStyleDeclaration,
  ): Record<string, string> {
    var found: Record<string, string> = {};
    Array.from(declarations).forEach(function (property) {
      var name = /var\(\s*(--(?!_|tw-)[\w-]+)/.exec(
        declarations.getPropertyValue(property),
      )?.[1];
      if (name) found[property] = name;
    });
    return found;
  }

  function collectTokenRules(
    rules: CSSRuleList,
    out: { selector: string; refs: Record<string, string> }[],
  ): void {
    Array.from(rules).forEach(function (rule) {
      if (rule instanceof CSSStyleRule) {
        var refs = tokenRefs(rule.style);
        if (
          Object.keys(refs).length &&
          CSS.supports("selector(" + rule.selectorText + ")")
        ) {
          out.push({ selector: rule.selectorText, refs: refs });
        }
      } else if (
        rule instanceof CSSMediaRule &&
        !window.matchMedia(rule.conditionText).matches
      ) {
        return;
      }
      if (rule instanceof CSSGroupingRule) {
        collectTokenRules(rule.cssRules, out);
      }
    });
  }

  function readableTokenRules(): {
    selector: string;
    refs: Record<string, string>;
  }[] {
    var out: { selector: string; refs: Record<string, string> }[] = [];
    Array.from(document.styleSheets).forEach(function (sheet) {
      if (sheet === livePatchSheet) return;
      if (sheet.href && new URL(sheet.href).origin !== window.location.origin) {
        return;
      }
      collectTokenRules(sheet.cssRules, out);
    });
    return out;
  }

  function addDesignSystemMarks(
    elements: Record<string, CapturedElement>,
    sources: Map<string, Element>,
  ): void {
    var rules = readableTokenRules();
    Object.entries(elements).forEach(function ([nodeId, entry]) {
      var el = sources.get(nodeId);
      if (!el) return;
      var source = el;
      var variant = source.getAttribute("data-variant");
      if (variant) entry.variant = variant;
      var tokens: Record<string, string> = {};
      rules.forEach(function (rule) {
        if (source.matches(rule.selector)) Object.assign(tokens, rule.refs);
      });
      if (source instanceof HTMLElement) {
        Object.assign(tokens, tokenRefs(source.style));
      }
      if (Object.keys(tokens).length) entry.tokens = tokens;
    });
  }

  function ownTexts(el: Element): string[] {
    return Array.from(el.childNodes)
      .filter(function (node) {
        return node.nodeType === Node.TEXT_NODE;
      })
      .map(function (node) {
        return (node.textContent ?? "").replace(/\s+/g, " ").trim();
      })
      .filter(Boolean);
  }

  async function readSource(file: string): Promise<string> {
    var res = await fetch(
      new URL(
        (file.charAt(0) === "/" ? "/@fs" + file : "/" + file) + "?raw",
        window.location.origin,
      ),
      { signal: AbortSignal.timeout(SOURCE_MAP_WAIT_MS) },
    );
    var source = res.ok ? parseRawModule(await res.text()) : null;
    if (source === null) throw new Error("source-unreadable");
    return source;
  }

  async function addDataBoundMarks(
    elements: Record<string, CapturedElement>,
    sources: Map<string, Element>,
    html: string,
  ): Promise<string> {
    var files = new Map<string, Promise<string>>();
    var stamped = html;
    await Promise.all(
      Object.entries(elements).map(async function ([nodeId, entry]) {
        var el = sources.get(nodeId);
        var texts = el ? ownTexts(el) : [];
        if (!texts.length) return;
        var file = entry.anchor.file;
        var pending = files.get(file) ?? readSource(file);
        files.set(file, pending);
        var [read] = await Promise.allSettled([pending]);
        if (read.status !== "fulfilled") return;
        var source = read.value;
        if (
          texts.every(function (text) {
            return textInSource(source, entry.anchor.line, text);
          })
        ) {
          return;
        }
        entry.dataBound = ["text"];
        var anchorKey =
          file + ":" + entry.anchor.line + ":" + entry.anchor.column;
        stamped = stamped.replace(
          NODE_ID_ATTRIBUTE + '="' + nodeId + '"',
          function (match) {
            return (
              match +
              " " +
              TEXT_FROM_DATA_ATTRIBUTE +
              '="' +
              anchorKey.replace(/&/g, "&amp;").replace(/"/g, "&quot;") +
              '"'
            );
          },
        );
      }),
    );
    return stamped;
  }

  function frameLocation(): FrameLocation {
    var url = new URL(window.location.href);
    var state = url.searchParams.get(STATE_PARAM);
    url.searchParams.delete(STATE_PARAM);
    return {
      route: url.pathname + url.search + url.hash,
      ...(state ? { state: state } : {}),
      width: window.innerWidth,
    };
  }

  function pageIsLoading(): boolean {
    return (
      document.readyState !== "complete" ||
      document.querySelector('[role="status"][aria-label*="loading" i]') !==
        null
    );
  }

  // Only the first load matters; a loaded app's own spinners must not stall every pick.
  var pageSettled = false;
  async function waitForPageToSettle(): Promise<void> {
    var deadline = Date.now() + PAGE_SETTLE_WAIT_MS;
    while (!pageSettled && pageIsLoading() && Date.now() < deadline) {
      await new Promise(function (resolve) {
        setTimeout(resolve, 200);
      });
    }
    if (!pageIsLoading()) pageSettled = true;
  }

  async function capture(
    requestId: number,
    mode: unknown,
    inlineResources: boolean,
    withCodeLocations: boolean,
  ): Promise<void> {
    if (capturing) {
      captureFailure(requestId, "busy");
      return;
    }
    var part = mode === "part" ? marked : null;
    if (mode === "part" && !part) {
      captureFailure(requestId, "nothing-picked");
      return;
    }
    capturing = true;
    try {
      // The bridge reports ready before the app renders; copying then saves its loading screen.
      if (!part) await waitForPageToSettle();
      var snapshot: RuntimeLayerSnapshot;
      var partRect: DOMRect | null = null;
      var partNodeId = "";
      var sources = new Map<string, Element>();
      try {
        part?.setAttribute(CAPTURE_ROOT, "");
        snapshot = serializeRuntimeLayerSnapshot({
          isVisualNode: function (el) {
            return (
              !/^(script|style|template|noscript|link|meta|title)$/i.test(
                el.tagName,
              ) &&
              !isOverlay(el) &&
              // Sonner's toast region is app chrome, not a screen layer.
              !el.matches('section[aria-label^="Notifications"][aria-live]')
            );
          },
          nodeIdFor: nodeIdFor,
          decorateClone: withCodeLocations
            ? function (source, _clone, nodeId) {
                if (!part || part.contains(source)) sources.set(nodeId, source);
              }
            : undefined,
          isBridgeHeadStyle: function (style) {
            return style === livePatchStyleElement;
          },
        });
        if (part) {
          partRect = part.getBoundingClientRect();
          partNodeId = nodeIdFor(part);
        }
      } finally {
        part?.removeAttribute(CAPTURE_ROOT);
      }
      if (!snapshot.ok) {
        captureFailure(requestId, snapshot.reason);
        return;
      }
      var viewport = {
        width: window.innerWidth,
        height: window.innerHeight,
        scrollX: window.scrollX,
        scrollY: window.scrollY,
      };
      var documentHeight = documentScrollHeight();
      var html = snapshot.html;
      var app = withCodeLocations
        ? { location: frameLocation(), elements: await codeLocations(sources) }
        : null;
      if (app) addDesignSystemMarks(app.elements, sources);
      if (app) html = await addDataBoundMarks(app.elements, sources, html);
      if (inlineResources) {
        var inlined = await inlineRuntimeSnapshotResources(
          html,
          INLINE_RESOURCE_BUDGET_BYTES,
        );
        if (inlined.errorCode === "export_too_large") {
          captureFailure(requestId, "snapshot-too-large");
          return;
        }
        html = inlined.html;
      }
      post({
        type: CAPTURE_RESULT,
        requestId,
        ok: true,
        html: html,
        viewport: viewport,
        documentHeight: documentHeight,
        ...(app ? { app: app } : {}),
        ...(partRect
          ? {
              part: {
                nodeId: partNodeId,
                width: partRect.width,
                height: partRect.height,
              },
            }
          : {}),
      });
    } catch {
      captureFailure(requestId, "snapshot-unavailable");
    } finally {
      capturing = false;
    }
  }

  function scheduleLivePatchApply(): void {
    if (livePatchFrame) return;
    livePatchFrame = requestAnimationFrame(function () {
      livePatchFrame = 0;
      void applyLivePatches();
    });
  }

  async function applyLivePatches(): Promise<void> {
    var run = ++livePatchRun;
    var nodeIds = new Set<string>();
    livePatches.forEach(function (patch) {
      patch.nodeIds.forEach(function (id) {
        nodeIds.add(id);
      });
    });
    var byId = new Map(Object.entries(reviewElementsById(Array.from(nodeIds))));
    var sources = new Map<string, Element>();
    livePatches.forEach(function (patch, index) {
      patch.nodeIds.forEach(function (id, k) {
        var el = byId.get(id);
        if (
          el &&
          (patch.text === undefined ||
            el.textContent.trim() === patch.text.trim())
        ) {
          sources.set(index + ":" + k, el);
        }
      });
    });
    var unavailable = new Set<string>();
    var located: Partial<Record<string, CapturedElement>> = await codeLocations(
      sources,
      unavailable,
    );
    if (run !== livePatchRun) return;
    var matches = livePatches.map(function (patch, index) {
      return patch.nodeIds.flatMap(function (id, k) {
        var el = byId.get(id);
        var entry = located[index + ":" + k];
        return el &&
          entry &&
          entry.anchor.file === patch.anchor.file &&
          entry.anchor.line === patch.anchor.line &&
          entry.anchor.column === patch.anchor.column
          ? [el]
          : [];
      });
    });

    document
      .querySelectorAll("[" + PATCH_ATTRIBUTE + "]")
      .forEach(function (el) {
        el.removeAttribute(PATCH_ATTRIBUTE);
      });
    while (livePatchSheet.cssRules.length) livePatchSheet.deleteRule(0);
    var tokens = new Map<Element, string[]>();
    var marked: { el: Element; state: LivePatchState }[] = [];
    livePatches.forEach(function (patch, index) {
      var elements = matches[index];
      if (!elements.length) return;
      livePatchSheet.insertRule(
        "[" + PATCH_ATTRIBUTE + "~=" + CSS.escape(patch.id) + "] {}",
        livePatchSheet.cssRules.length,
      );
      var rule = livePatchSheet.cssRules[
        livePatchSheet.cssRules.length - 1
      ] as CSSStyleRule;
      rule.style.setProperty(patch.property, patch.value, "important");
      elements.forEach(function (el) {
        tokens.set(el, (tokens.get(el) ?? []).concat(patch.id));
        marked.push({ el: el, state: patch.state });
      });
    });
    tokens.forEach(function (ids, el) {
      el.setAttribute(PATCH_ATTRIBUTE, ids.join(" "));
    });
    livePatchMarked = marked.filter(function (entry) {
      return entry.state !== "missed";
    });
    drawLivePatchMarks();
    var results = livePatches.map(function (patch, index) {
      var lookupFailed = patch.nodeIds.filter(function (_id, k) {
        return unavailable.has(index + ":" + k);
      }).length;
      return lookupFailed
        ? {
            id: patch.id,
            matched: matches[index].length,
            unavailable: lookupFailed,
          }
        : { id: patch.id, matched: matches[index].length };
    });
    var counts = JSON.stringify(results);
    if (counts !== livePatchCounts) {
      livePatchCounts = counts;
      post({ type: LIVE_PATCH_RESULT, results: results });
    }
  }

  function drawLivePatchMarks(): void {
    if (!livePatchMarkLayer) {
      if (!livePatchMarked.length) return;
      livePatchMarkLayer = createLivePatchOverlay();
    }
    livePatchMarkLayer.replaceChildren(...livePatchMarked.map(livePatchMark));
  }

  function createLivePatchOverlay(): HTMLElement {
    var overlay = document.createElement("div");
    overlay.setAttribute(OVERLAY, "");
    overlay.style.cssText =
      "position:fixed;inset:0;pointer-events:none;z-index:2147483646";
    var keyframes = document.createElement("style");
    keyframes.textContent =
      "@keyframes an-live-patch-spin{to{transform:rotate(360deg)}}";
    overlay.appendChild(keyframes);
    var marks = document.createElement("div");
    overlay.appendChild(marks);
    document.body.appendChild(overlay);
    return marks;
  }

  function livePatchMark(entry: {
    el: Element;
    state: LivePatchState;
  }): HTMLElement {
    var rect = rectOf(entry.el);
    var mark = document.createElement("div");
    mark.setAttribute("data-an-live-patch-state", entry.state);
    mark.style.cssText =
      "position:fixed;box-sizing:border-box;border:1.5px " +
      (entry.state === "building" ? "dashed" : "dotted") +
      " currentColor;left:" +
      rect.left +
      "px;top:" +
      rect.top +
      "px;width:" +
      rect.width +
      "px;height:" +
      rect.height +
      "px";
    if (entry.state === "building") {
      var spinner = document.createElement("span");
      spinner.style.cssText =
        "position:absolute;top:-8px;right:-8px;width:12px;height:12px;box-sizing:border-box;border:2px solid currentColor;border-top-color:transparent;border-radius:50%;animation:an-live-patch-spin .8s linear infinite";
      mark.appendChild(spinner);
    }
    return mark;
  }

  var livePatchWatching = false;
  function watchLivePatches(): void {
    if (livePatchWatching) return;
    livePatchWatching = true;
    window.addEventListener("scroll", drawLivePatchMarks, {
      capture: true,
      passive: true,
    });
    window.addEventListener("resize", drawLivePatchMarks, { passive: true });
    window.addEventListener("popstate", scheduleLivePatchApply);
    var pushState = history.pushState;
    var replaceState = history.replaceState;
    history.pushState = function (data, unused, url) {
      pushState.call(history, data, unused, url);
      scheduleLivePatchApply();
    };
    history.replaceState = function (data, unused, url) {
      replaceState.call(history, data, unused, url);
      scheduleLivePatchApply();
    };
    new MutationObserver(function (records) {
      if (
        records.some(function (record) {
          return !(
            record.target instanceof Element && isOverlay(record.target)
          );
        })
      ) {
        scheduleLivePatchApply();
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  window.addEventListener("message", function (event: MessageEvent) {
    if (event.source !== window.parent) return;
    var data = event.data as {
      type?: unknown;
      active?: unknown;
      down?: unknown;
      index?: unknown;
      requestId?: unknown;
      mode?: unknown;
      inlineResources?: unknown;
      codeLocations?: unknown;
      pin?: unknown;
      pins?: unknown;
      selector?: unknown;
      styles?: unknown;
      patches?: unknown;
    } | null;
    if (!data || typeof data.type !== "string") return;
    if (data.type.indexOf("agent-native:review-") === 0) {
      answerReview(data as Record<string, unknown>);
      return;
    }
    if (data.type === REVIEW_WATCH) {
      setReviewWatch(data.active === true);
      return;
    }
    if (data.type === PING) {
      postReady();
      return;
    }
    if (data.type === LIVE_PATCH_SET) {
      if (!Array.isArray(data.patches)) return;
      watchLivePatches();
      livePatches = data.patches as LivePatch[];
      livePatchCounts = "";
      void applyLivePatches();
      return;
    }
    if (data.type === SELECT) {
      if (data.active === true) startSelecting();
      else stopSelecting();
      return;
    }
    if (data.type === ALT_STATE) {
      altPickOn = true;
      setAltHeld(data.down === true);
      return;
    }
    if (data.type === MARK) {
      if (typeof data.index === "number") setMark(data.index);
      return;
    }
    if (data.type === PIN_STYLE) {
      applyPinStyle(data.pin as string, data.selector, data.styles);
      return;
    }
    if (data.type === PIN_TEXT) {
      startTextEdit(data.pin, data.selector);
      return;
    }
    if (data.type === PIN_CLEAR) {
      clearPins(data.pins);
      return;
    }
    if (data.type === PIN_FOCUS) {
      focusPin(data.pin, data.selector);
      return;
    }
    if (data.type === CAPTURE) {
      if (typeof data.requestId !== "number") return;
      void capture(
        data.requestId,
        data.mode,
        data.inlineResources === true,
        data.codeLocations === true,
      );
    }
  });

  postReady();
})();
