import { buildSourceEquivalentSelector } from "../../../../shared/source-equivalent-selector";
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
  var MARK_RECT = "agent-native:interact-mark-rect";
  var CANCEL = "agent-native:interact-select-cancel";
  var CAPTURE_RESULT = "agent-native:interact-capture-result";
  var CAPTURE_ROOT = "data-agent-native-capture-root";
  var OVERLAY = "data-agent-native-interact-capture-overlay";
  var MAX_CHAIN = 64;
  var INLINE_RESOURCE_BUDGET_BYTES = 5_000_000;

  var selecting = false;
  var capturing = false;
  var hoverBox: HTMLElement | null = null;
  var markBox: HTMLElement | null = null;
  var chain: Element[] = [];
  var marked: Element | null = null;

  function post(message: Record<string, unknown>): void {
    window.parent.postMessage(message, "*");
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

  function onClick(event: MouseEvent): void {
    swallow(event);
    var target = pickTarget(event);
    if (!target) return;
    chain = [];
    for (
      var node: Element | null = target;
      node &&
      node !== document.body &&
      node !== document.documentElement &&
      chain.length < MAX_CHAIN;
      node = node.parentElement
    ) {
      chain.push(node);
    }
    setMark(0);
    post({
      type: PICK,
      chain: chain.map(function (el) {
        return {
          sourceId: nodeIdFor(el),
          selector: buildSourceEquivalentSelector(el),
          tag: el.tagName.toLowerCase(),
          rect: rectOf(el),
        };
      }),
    });
  }

  function onKeyDown(event: KeyboardEvent): void {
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
    hoverBox = box("hover");
    window.addEventListener("pointermove", onPointerMove, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKeyDown, true);
    POINTER_EVENTS.forEach(function (type) {
      window.addEventListener(type, swallow, true);
    });
  }

  function stopSelecting(): void {
    if (!selecting) return;
    selecting = false;
    window.removeEventListener("pointermove", onPointerMove, true);
    window.removeEventListener("click", onClick, true);
    window.removeEventListener("keydown", onKeyDown, true);
    POINTER_EVENTS.forEach(function (type) {
      window.removeEventListener(type, swallow, true);
    });
    hoverBox?.remove();
    hoverBox = null;
    clearMark();
  }

  function structuralPath(el: Element): string {
    var parts: string[] = [];
    for (
      var node: Element | null = el;
      node && node !== document.documentElement;
      node = node.parentElement
    ) {
      var parent: Element | null = node.parentElement;
      var position = parent
        ? Array.prototype.indexOf.call(parent.children, node)
        : 0;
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
      el.getAttribute("data-agent-native-node-id")?.trim() ||
      "capture-" + hash(structuralPath(el))
    );
  }

  function captureFailure(requestId: number, reason: string): void {
    post({ type: CAPTURE_RESULT, requestId, ok: false, reason: reason });
  }

  async function capture(
    requestId: number,
    mode: unknown,
    inlineResources: boolean,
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
      var snapshot: RuntimeLayerSnapshot;
      var partRect: DOMRect | null = null;
      var partNodeId = "";
      try {
        part?.setAttribute(CAPTURE_ROOT, "");
        snapshot = serializeRuntimeLayerSnapshot({
          isVisualNode: function (el) {
            return (
              !/^(script|style|template|noscript|link|meta|title)$/i.test(
                el.tagName,
              ) && !isOverlay(el)
            );
          },
          nodeIdFor: nodeIdFor,
          isBridgeHeadStyle: function () {
            return false;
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
      var documentHeight = document.documentElement.scrollHeight;
      var html = snapshot.html;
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

  window.addEventListener("message", function (event: MessageEvent) {
    if (event.source !== window.parent) return;
    var data = event.data as {
      type?: unknown;
      active?: unknown;
      index?: unknown;
      requestId?: unknown;
      mode?: unknown;
      inlineResources?: unknown;
    } | null;
    if (!data || typeof data.type !== "string") return;
    if (data.type === PING) {
      post({ type: READY });
      return;
    }
    if (data.type === SELECT) {
      if (data.active === true) startSelecting();
      else stopSelecting();
      return;
    }
    if (data.type === MARK) {
      if (typeof data.index === "number") setMark(data.index);
      return;
    }
    if (data.type === CAPTURE) {
      if (typeof data.requestId !== "number") return;
      void capture(data.requestId, data.mode, data.inlineResources === true);
    }
  });

  post({ type: READY });
})();
