import { copyExportImageSource } from "../../../../shared/export-image-source";
import { itemAt } from "../../../../shared/item-at";

export interface RuntimeLayerSnapshotHooks {
  isVisualNode(el: Element): boolean;
  nodeIdFor(el: Element): string;
  decorateClone?(source: Element, clone: Element, nodeId: string): void;
  isBridgeHeadStyle(style: HTMLStyleElement): boolean;
}

export type RuntimeLayerSnapshot =
  | { ok: true; html: string; nodeCount: number }
  | { ok: false; reason: "snapshot-unavailable" | "snapshot-too-large" };

export const RUNTIME_LAYER_SNAPSHOT_MAX_CHARS = 2_000_000;

export function serializeRuntimeLayerSnapshot(
  hooks: RuntimeLayerSnapshotHooks,
  options: {
    excludedRoot?: Element;
    preparedImageSources?: Map<HTMLImageElement, HTMLImageElement>;
    unavailableImageSources?: Set<HTMLImageElement>;
  } = {},
): RuntimeLayerSnapshot {
  var excludedRoot = options.excludedRoot;
  var preparedImageSources = options.preparedImageSources;
  var unavailableImageSources = options.unavailableImageSources;
  var body = document.querySelector("body");
  if (!body) return { ok: false, reason: "snapshot-unavailable" };
  var snapshotFailures: string[] = [];

  function cloneRuntimeStylesheet(
    sourceNode: HTMLStyleElement | HTMLLinkElement,
    cloneNode: Element,
  ): Element {
    try {
      if (!sourceNode.sheet) throw new Error("stylesheet unavailable");
      var cssText = Array.from(sourceNode.sheet.cssRules, function (rule) {
        return rule.cssText;
      }).join("\n");
      if (sourceNode instanceof HTMLStyleElement) {
        (cloneNode as HTMLStyleElement).textContent = cssText;
        return cloneNode;
      }
      var style = document.createElement("style");
      Array.from(cloneNode.attributes).forEach(function (attribute) {
        if (
          !/^(?:href|rel|crossorigin|integrity|referrerpolicy|fetchpriority|as)$/i.test(
            attribute.name,
          )
        ) {
          style.setAttribute(attribute.name, attribute.value);
        }
      });
      style.setAttribute("data-agent-native-stylesheet-base", sourceNode.href);
      style.textContent = cssText;
      return style;
    } catch (error) {
      if (
        sourceNode instanceof HTMLLinkElement &&
        sourceNode.href &&
        error instanceof DOMException &&
        error.name === "SecurityError"
      ) {
        return cloneNode;
      }
      if (!snapshotFailures.includes("stylesheet-cssom-unavailable")) {
        snapshotFailures.push("stylesheet-cssom-unavailable");
      }
      return cloneNode;
    }
  }

  var sourceNodes = Array.prototype.slice.call(
    body.querySelectorAll("*"),
  ) as Element[];
  var cloneBody = body.cloneNode(true) as HTMLElement;
  var cloneNodes = Array.prototype.slice.call(
    cloneBody.querySelectorAll("*"),
  ) as Element[];
  var nodeCount = 0;
  for (
    var index = 0;
    index < sourceNodes.length && index < cloneNodes.length;
    index += 1
  ) {
    var sourceNode = itemAt(sourceNodes, index);
    var cloneNode = itemAt(cloneNodes, index);
    if (!sourceNode || !cloneNode) break;
    var sourceIsStylesheet =
      sourceNode instanceof HTMLStyleElement ||
      (sourceNode instanceof HTMLLinkElement &&
        sourceNode.relList.contains("stylesheet"));
    if (
      excludedRoot?.contains(sourceNode) ||
      (!hooks.isVisualNode(sourceNode) && !sourceIsStylesheet)
    ) {
      cloneNode.setAttribute("data-an-runtime-layer-remove", "true");
      continue;
    }
    if (!hooks.isVisualNode(sourceNode)) {
      if (
        sourceNode instanceof HTMLStyleElement ||
        sourceNode instanceof HTMLLinkElement
      ) {
        var clonedStylesheet = cloneRuntimeStylesheet(sourceNode, cloneNode);
        if (clonedStylesheet !== cloneNode)
          cloneNode.replaceWith(clonedStylesheet);
      }
      continue;
    }
    var runtimeNodeId = hooks.nodeIdFor(sourceNode);
    cloneNode.setAttribute("data-agent-native-node-id", runtimeNodeId);
    cloneNode.removeAttribute("data-agent-native-runtime-locked");
    cloneNode.removeAttribute("data-an-patch");
    if (
      sourceNode instanceof HTMLInputElement &&
      cloneNode instanceof HTMLInputElement
    ) {
      if (sourceNode.type === "file") {
        if (sourceNode.files?.length) {
          snapshotFailures.push("form-state-unavailable");
        }
      } else if (sourceNode.type !== "hidden") {
        var inputValue =
          sourceNode.type === "password"
            ? "x".repeat(sourceNode.value.length)
            : sourceNode.value;
        cloneNode.setAttribute("value", inputValue);
        if (sourceNode.checked) cloneNode.setAttribute("checked", "");
        else cloneNode.removeAttribute("checked");
        if (sourceNode.indeterminate) {
          snapshotFailures.push("form-state-unavailable");
        }
      }
    } else if (
      sourceNode instanceof HTMLTextAreaElement &&
      cloneNode instanceof HTMLTextAreaElement
    ) {
      cloneNode.textContent = sourceNode.value;
    } else if (
      sourceNode instanceof HTMLOptionElement &&
      cloneNode instanceof HTMLOptionElement
    ) {
      if (sourceNode.selected) cloneNode.setAttribute("selected", "");
      else cloneNode.removeAttribute("selected");
    }
    if (
      sourceNode instanceof HTMLVideoElement ||
      (sourceNode instanceof HTMLAudioElement && sourceNode.controls)
    ) {
      snapshotFailures.push("visual-media");
    }
    if (sourceNode instanceof HTMLCanvasElement) {
      snapshotFailures.push("canvas-unavailable");
    }
    if (sourceNode instanceof HTMLIFrameElement) {
      snapshotFailures.push("embedded-document-unavailable");
    }
    if (sourceNode.localName === "foreignobject") {
      snapshotFailures.push("foreign-object-unavailable");
    }
    if (
      sourceNode instanceof HTMLImageElement &&
      cloneNode instanceof HTMLImageElement
    ) {
      var preparedImage = preparedImageSources?.get(sourceNode);
      copyExportImageSource(preparedImage || sourceNode, cloneNode);
      if (unavailableImageSources?.has(sourceNode)) {
        snapshotFailures.push("image-unavailable");
      }
    }
    hooks.decorateClone?.(sourceNode, cloneNode, runtimeNodeId);
    nodeCount += 1;
  }
  cloneBody
    .querySelectorAll("[data-an-runtime-layer-remove]")
    .forEach(function (node) {
      node.remove();
    });
  cloneBody
    .querySelectorAll(
      "script,template,noscript,meta,title,iframe,object,embed,base,foreignObject,video,audio,source,track,animate,set,link:not([rel~='stylesheet'])",
    )
    .forEach(function (node) {
      node.remove();
    });
  ([cloneBody] as Element[])
    .concat(
      Array.prototype.slice.call(cloneBody.querySelectorAll("*")) as Element[],
    )
    .forEach(function (node: Element) {
      Array.prototype.slice.call(node.attributes).forEach(function (
        attribute: Attr,
      ) {
        var name = String(attribute.name || "").toLowerCase();
        var value = String(attribute.value || "");
        if (
          name.indexOf("on") === 0 ||
          name === "srcdoc" ||
          name === "autofocus" ||
          name === "action" ||
          name === "formaction" ||
          /javascript\s*:/i.test(value)
        ) {
          node.removeAttribute(attribute.name);
        }
      });
    });
  cloneBody.setAttribute("data-agent-native-node-id", hooks.nodeIdFor(body));
  cloneBody.setAttribute("data-an-runtime-layer-snapshot", "true");
  var cloneHtml = document.documentElement.cloneNode(false) as HTMLElement;
  var cloneHead = document.createElement("head");
  Array.from(document.querySelector("head")?.children ?? []).forEach(
    function (node) {
      if (node instanceof HTMLStyleElement && hooks.isBridgeHeadStyle(node)) {
        return;
      }
      if (
        node instanceof HTMLStyleElement ||
        (node instanceof HTMLLinkElement && node.relList.contains("stylesheet"))
      ) {
        if (
          (node instanceof HTMLStyleElement && node.sheet?.disabled) ||
          (node instanceof HTMLLinkElement && node.disabled)
        ) {
          return;
        }
        var cloneNode = node.cloneNode(true) as Element;
        cloneHead.appendChild(cloneRuntimeStylesheet(node, cloneNode));
      }
    },
  );
  Array.from(
    "adoptedStyleSheets" in document ? document.adoptedStyleSheets : [],
  ).forEach(function (sheet) {
    try {
      var adoptedStyle = document.createElement("style");
      adoptedStyle.textContent = Array.from(sheet.cssRules, function (rule) {
        return rule.cssText;
      }).join("\n");
      cloneHead.appendChild(adoptedStyle);
    } catch {
      snapshotFailures.push("adopted-stylesheet-unavailable");
    }
  });
  if (snapshotFailures.length > 0) {
    cloneHtml.setAttribute(
      "data-agent-native-export-resource-failures",
      snapshotFailures.join(","),
    );
  }
  cloneHtml.appendChild(cloneHead);
  cloneHtml.appendChild(cloneBody);
  var html = "<!doctype html>" + cloneHtml.outerHTML;
  if (html.length > RUNTIME_LAYER_SNAPSHOT_MAX_CHARS)
    return { ok: false, reason: "snapshot-too-large" };
  return { ok: true, html: html, nodeCount: nodeCount };
}
