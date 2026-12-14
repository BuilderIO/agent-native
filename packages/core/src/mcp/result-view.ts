import type { ActionMcpAppResultView } from "../action.js";
import type { McpResultViewAnswer } from "../shared/mcp-result-view.js";
import {
  type EmbedCredentialGuard,
  redactEmbedCredentials,
} from "./execute-action-call.js";

/**
 * Most characters of JSON one answer may carry. Hosts store the whole tool
 * result with the chat, so a long page must not travel whole.
 */
export const RESULT_VIEW_DATA_MAX_CHARS = 100_000;

const jsonSize = (value: unknown): number => JSON.stringify(value).length;

function fitString(value: string, budget: number): string {
  let low = 0;
  let high = value.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (jsonSize(value.slice(0, middle)) <= budget) low = middle;
    else high = middle - 1;
  }
  const lastUnit = value.charCodeAt(low - 1);
  const splitsPair = lastUnit >= 0xd800 && lastUnit <= 0xdbff;
  const kept = value.slice(0, splitsPair ? low - 1 : low);
  const lineBreak = kept.lastIndexOf("\n");
  return lineBreak > kept.length / 2 ? kept.slice(0, lineBreak) : kept;
}

function fitArray(value: unknown[], budget: number): unknown[] {
  const kept: unknown[] = [];
  let left = budget - 2;
  for (const item of value) {
    const size = jsonSize(item) + 1;
    if (size > left) {
      if (kept.length === 0) kept.push(fit(item, left - 1));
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
  let left = budget - 2;
  for (const [key] of fields) left -= jsonSize(key) + 2;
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
 * start. `undefined` means the action had nothing to show.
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

/**
 * Builds the `_meta` answer for one finished call. The action already ran, so
 * the caller reports a throw from here in its log and sends no answer.
 */
export async function resultViewAnswer(
  view: ActionMcpAppResultView,
  call: { args: Record<string, unknown>; result: unknown },
  guard: EmbedCredentialGuard,
): Promise<McpResultViewAnswer | undefined> {
  const answer = fitResultViewData(await view.data(call));
  return answer
    ? { ...answer, data: redactEmbedCredentials(answer.data, guard) }
    : undefined;
}
