import { TOKEN_FILES, type TokenFiles } from "./source.js";

export { TokenError } from "./dtcg.js";
export {
  exportForFigma,
  formatTokenFile,
  importFromFigma,
  textStylesForFigma,
  TokenImportError,
  type FigmaTextStyle,
  type ImportResult,
} from "./round-trip.js";
export { readTokenFiles, type TokenFiles, type TextStyle } from "./source.js";

/** Give each authoring session its own values, independent of the running UI. */
export function getTokenFiles(): TokenFiles {
  return structuredClone(TOKEN_FILES);
}
