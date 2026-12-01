import { promoteAuthoredSvgArtworkInHtml } from "./authored-svg-layers.js";
import {
  type CodeLayerSource,
  type CodeLayerSourceEdit,
  ensureCodeLayerNodeIdsInHtml,
  flattenRedundantWrappersInHtml,
  wrapBareTextLeavesInHtml,
} from "./code-layer.js";
import { memoizeByContent } from "./memoize-by-content.js";

export function normalizeScreenHtml(
  html: string,
  options: {
    source?: CodeLayerSource;
    onSourceEdit?: (edit: CodeLayerSourceEdit) => void;
  } = {},
): { content: string; changed: boolean } {
  const wrapped = wrapBareTextLeavesInHtml(html, options);
  const stamped = ensureCodeLayerNodeIdsInHtml(wrapped.content, options);
  return {
    content: stamped.content,
    changed: wrapped.changed || stamped.changed,
  };
}

const annotatedScreenHtml = memoizeByContent(
  4,
  (content) => normalizeScreenHtml(content).content,
);

export function clearQaScreenAnnotationCache(): void {
  annotatedScreenHtml.clear();
}

export function annotateScreenHtmlForPersist(
  content: string,
  fileType: string | null | undefined,
): string {
  if ((fileType ?? "html") !== "html") return content;
  if (typeof content !== "string" || !content.trim()) return content;
  try {
    return annotatedScreenHtml(content);
  } catch {
    return content;
  }
}

/**
 * For screens the agent authors from scratch: also drops wrapper divs that
 * render nothing and turns inline SVG artwork into vector layers, so the layer
 * tree the user inherits stays flat and editable. Not applied to copies,
 * imports, or restores, whose structure belongs to the user.
 */
export function annotateAgentScreenHtmlForPersist(
  content: string,
  fileType: string | null | undefined,
): string {
  if ((fileType ?? "html") !== "html") return content;
  if (typeof content !== "string" || !content.trim()) return content;
  return annotateScreenHtmlForPersist(
    flattenRedundantWrappersInHtml(
      promoteAuthoredSvgArtworkInHtml(content).content,
    ).content,
    fileType,
  );
}
