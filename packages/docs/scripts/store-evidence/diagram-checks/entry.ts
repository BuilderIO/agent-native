import {
  exportToSvg,
  serializeAsJSON,
  convertToExcalidrawElements,
} from "@excalidraw/excalidraw";
import { parseMermaidToExcalidraw } from "@excalidraw/mermaid-to-excalidraw";
import mermaid from "mermaid";

mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });

Object.assign(window, {
  async runMermaid(src: string) {
    const { svg } = await mermaid.render(
      "g" + Math.random().toString(36).slice(2),
      src,
    );
    return svg;
  },
  async convert(src: string) {
    const { elements } = await parseMermaidToExcalidraw(src, {});
    return elements;
  },
  finalize(skeleton: Parameters<typeof convertToExcalidrawElements>[0]) {
    return convertToExcalidrawElements(skeleton, { regenerateIds: false });
  },
  async toSvg(elements: Parameters<typeof exportToSvg>[0]["elements"]) {
    const svg = await exportToSvg({
      elements,
      appState: { exportBackground: true },
      files: {},
    });
    return new XMLSerializer().serializeToString(svg);
  },
  serialize(
    elements: Parameters<typeof serializeAsJSON>[0],
    appState: Parameters<typeof serializeAsJSON>[1],
  ) {
    return serializeAsJSON(elements, appState, {}, "database");
  },
  __ready: true,
});
