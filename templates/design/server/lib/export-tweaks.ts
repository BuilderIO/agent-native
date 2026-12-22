import {
  readTokenStore,
  tokenCssVars,
  withoutTokenKeys,
} from "../../shared/design-token-store.js";
import {
  renderResolvedRootBlock,
  resolveTweaksToCssVars,
} from "../../shared/resolve-tweaks.js";

export function savedTweakCssVars(
  designData: string | null | undefined,
): Record<string, string> {
  if (!designData) return {};
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(designData) ?? {};
  } catch (error) {
    throw new Error(
      `The design's saved tweaks could not be read, so the export would not match the canvas: ${String(error)}`,
    );
  }
  return {
    ...resolveTweaksToCssVars(
      Array.isArray(data.tweaks) ? data.tweaks : [],
      data.tweakSelections && typeof data.tweakSelections === "object"
        ? withoutTokenKeys(
            data.tweakSelections as Record<string, string | number | boolean>,
          )
        : {},
    ),
    ...tokenCssVars(readTokenStore(data)),
  };
}

export function injectSavedTweakStyle(
  html: string,
  cssVars: Record<string, string>,
): string {
  const rootBlock = renderResolvedRootBlock(cssVars);
  if (!rootBlock) return html;
  const styleTag = `<style data-agent-native-export-tweaks>\n${rootBlock.replace(/;$/gm, " !important;")}\n</style>`;
  const closeHead = html.search(/<\/head\s*>/i);
  return closeHead === -1
    ? `${styleTag}\n${html}`
    : `${html.slice(0, closeHead)}${styleTag}\n${html.slice(closeHead)}`;
}
