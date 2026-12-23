import type { McpResultViewAnswer } from "./mcp-result-view.js";

/**
 * Most characters of JSON one answer may carry. Hosts store the whole tool
 * result with the chat, so a long page must not travel whole.
 */
export const RESULT_VIEW_DATA_MAX_CHARS = 100_000;

const jsonSize = (value: unknown): number => JSON.stringify(value).length;

/** The start of `value` up to `end`, or up to the pair `end` would split. */
function cut(value: string, end: number): string {
  const last = value.charCodeAt(end - 1);
  const next = value.charCodeAt(end);
  const splitsPair =
    last >= 0xd800 && last <= 0xdbff && next >= 0xdc00 && next <= 0xdfff;
  return value.slice(0, splitsPair ? end - 1 : end);
}

function fitString(value: string, budget: number): string {
  let low = 0;
  let high = value.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (jsonSize(cut(value, middle)) <= budget) low = middle;
    else high = middle - 1;
  }
  const kept = cut(value, low);
  const lineBreak = kept.lastIndexOf("\n");
  return lineBreak > kept.length / 2 ? kept.slice(0, lineBreak) : kept;
}

function fitArray(value: unknown[], budget: number): unknown[] {
  const kept: unknown[] = [];
  let left = budget - 2;
  for (const item of value) {
    const size = jsonSize(item) + (kept.length > 0 ? 1 : 0);
    if (size > left) {
      if (kept.length === 0) kept.push(fit(item, left));
      break;
    }
    kept.push(item);
    left -= size;
  }
  return kept;
}

/**
 * Small fields are fitted first, so a title or an id stays whole and the long
 * body takes the cut.
 */
function fitObject(
  value: Record<string, unknown>,
  budget: number,
): Record<string, unknown> {
  const fields = Object.entries(value);
  let left = budget - 2 - Math.max(0, fields.length - 1);
  for (const [key] of fields) left -= jsonSize(key) + 1;
  const sized = fields
    .map(([key, field]) => ({ key, field, size: jsonSize(field) }))
    .sort((a, b) => a.size - b.size);
  const fitted = new Map<string, unknown>();
  sized.forEach(({ key, field, size }, index) => {
    const share = Math.floor(left / (sized.length - index));
    const kept = size <= share ? field : fit(field, share);
    fitted.set(key, kept);
    left -= jsonSize(kept);
  });
  return Object.fromEntries(fields.map(([key]) => [key, fitted.get(key)]));
}

function fit(value: unknown, budget: number): unknown {
  if (jsonSize(value) <= budget) return value;
  if (typeof value === "string") return fitString(value, budget);
  if (Array.isArray(value)) return fitArray(value, budget);
  if (value && typeof value === "object") {
    return fitObject(value as Record<string, unknown>, budget);
  }
  return value;
}

/**
 * The answer a result view draws, cut to `maxChars` of JSON with `truncated`
 * set when it was longer. Arrays keep their first items and long text its
 * start. `undefined` means there is nothing to show. Throws on data that is
 * not JSON or that no cut can fit.
 */
export function fitResultViewData(
  data: unknown,
  maxChars = RESULT_VIEW_DATA_MAX_CHARS,
): McpResultViewAnswer | undefined {
  if (data === undefined || data === null) return undefined;
  const json = JSON.stringify(data);
  const plain: unknown = JSON.parse(json);
  if (json.length <= maxChars) return { data: plain };
  const fitted = fit(plain, maxChars);
  const size = jsonSize(fitted);
  if (size > maxChars) {
    throw new Error(
      `The result view's data is ${size} characters after cutting; the most is ${maxChars}.`,
    );
  }
  return { data: fitted, truncated: true };
}
