import type { ContextTokenCountMethod } from "../../shared/context-xray.js";
import type { EngineContentPart, EngineMessage } from "../engine/types.js";

type TokenCounter = (text: string) => number;

let tokenizerPromise: Promise<TokenCounter | null> | undefined;
const TOKENIZER_MODULE_ID = "@anthropic-ai/tokenizer";

async function loadTokenizer(): Promise<TokenCounter | null> {
  if (!tokenizerPromise) {
    // Token counting is server-only. Keep this optional dependency out of
    // browser bundles: tiktoken's WASM entry cannot be loaded by Rolldown's
    // browser fallback, while the documented estimate below is sufficient
    // when an edge runtime cannot resolve the tokenizer.
    tokenizerPromise = import(/* @vite-ignore */ TOKENIZER_MODULE_ID)
      .then((mod): TokenCounter | null => {
        // The package's countTokens rebuilds the BPE encoder on every call
        // (~20 ms); counting a whole context part by part before each model
        // call turned that into seconds of dead time per turn.
        if (typeof mod.getTokenizer === "function") {
          const encoder = mod.getTokenizer() as {
            encode(text: string, allowedSpecial: "all"): ArrayLike<number>;
          };
          return (text) =>
            countInBoundedRuns(text.normalize("NFKC"), (piece) =>
              piece ? encoder.encode(piece, "all").length : 0,
            );
        }
        return typeof mod.countTokens === "function"
          ? (mod.countTokens as TokenCounter)
          : null;
      })
      .catch(() => null);
  }
  return tokenizerPromise;
}

const MAX_ENCODED_RUN_CHARS = 1024;
const NON_SPACE_RUN = /\S+/g;

/**
 * Counts `text` with `encode`, slicing each whitespace-free run longer than
 * 1024 characters. BPE merging is quadratic in the length of one run, so a
 * 70,000-character run cost seconds of CPU per count. Text without such a run
 * counts exactly; a sliced run can differ by about one token per slice.
 */
export function countInBoundedRuns(
  text: string,
  encode: (piece: string) => number,
): number {
  let tokens = 0;
  let cursor = 0;
  for (const match of text.matchAll(NON_SPACE_RUN)) {
    const run = match[0];
    if (run.length <= MAX_ENCODED_RUN_CHARS) continue;
    tokens += encode(text.slice(cursor, match.index));
    for (let start = 0; start < run.length; ) {
      let end = Math.min(run.length, start + MAX_ENCODED_RUN_CHARS);
      const last = run.charCodeAt(end - 1);
      if (end < run.length && last >= 0xd800 && last <= 0xdbff) end -= 1;
      tokens += encode(run.slice(start, end));
      start = end;
    }
    cursor = match.index + run.length;
  }
  return tokens + encode(text.slice(cursor));
}

function estimateTextTokens(text: string): number {
  return Math.max(1, Math.ceil((text || "").length / 4));
}

function decodedByteLength(base64: string): number {
  const normalized = (base64 || "").replace(/\s+/g, "");
  if (!normalized) return 0;
  const padding = normalized.endsWith("==")
    ? 2
    : normalized.endsWith("=")
      ? 1
      : 0;
  return Math.max(0, Math.floor((normalized.length * 3) / 4) - padding);
}

export interface TokenCountResult {
  tokens: number;
  method: ContextTokenCountMethod;
}

export async function countTextTokens(text: string): Promise<TokenCountResult> {
  const counter = await loadTokenizer();
  if (counter) {
    try {
      return { tokens: Math.max(1, counter(text || "")), method: "exact" };
    } catch {
      // Fall through to the documented char/4 estimate.
    }
  }
  return { tokens: estimateTextTokens(text), method: "estimate" };
}

function estimateBinaryTokens(
  part: Extract<EngineContentPart, { data: string }>,
) {
  const bytes = decodedByteLength(part.data);
  return Math.max(1, Math.ceil(bytes / 4));
}

export async function countPartTokens(
  part: EngineContentPart,
): Promise<TokenCountResult> {
  if (part.type === "text") return countTextTokens(part.text);
  if (part.type === "thinking") return countTextTokens(part.text);
  if (part.type === "tool-call") {
    return countTextTokens(`${part.name}\n${JSON.stringify(part.input)}`);
  }
  if (part.type === "tool-result") return countTextTokens(part.content);
  if (part.type === "image" || part.type === "file") {
    return { tokens: estimateBinaryTokens(part), method: "estimate" };
  }
  return { tokens: 1, method: "estimate" };
}

export async function countMessageTokens(
  messages: EngineMessage[],
): Promise<TokenCountResult> {
  let tokens = 0;
  let method: ContextTokenCountMethod = "exact";
  for (const message of messages) {
    for (const part of message.content) {
      const count = await countPartTokens(part);
      tokens += count.tokens;
      if (count.method === "estimate") method = "estimate";
    }
  }
  return { tokens, method };
}
