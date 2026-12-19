import mermaid from "mermaid";
// @ts-ignore
import { parseMermaidToExcalidraw } from "@excalidraw/mermaid-to-excalidraw";
// @ts-ignore
import { exportToSvg, serializeAsJSON, convertToExcalidrawElements } from "@excalidraw/excalidraw";

mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });

(window as any).runMermaid = async (src: string) => {
  const { svg } = await mermaid.render("g" + Math.random().toString(36).slice(2), src);
  return svg;
};
(window as any).convert = async (src: string) => {
  await mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });
  const r: any = await parseMermaidToExcalidraw(src, {});
  return r.elements ?? r;
};
(window as any).finalize = (skeleton: any[]) => convertToExcalidrawElements(skeleton, { regenerateIds: false });
(window as any).toSvg = async (elements: any[]) => {
  const svg: any = await exportToSvg({ elements, appState: { exportBackground: true } as any, files: {} });
  return new XMLSerializer().serializeToString(svg);
};
(window as any).serialize = (elements: any[], appState: any) =>
  serializeAsJSON(elements, appState ?? { gridSize: null }, "database", 2);
(window as any).__ready = true;
