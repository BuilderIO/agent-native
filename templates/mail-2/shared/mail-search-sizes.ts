export type MailSearchSizeOperator = "size" | "larger" | "smaller";

export const MAIL_SEARCH_SIZE_OPERATORS = new Set<string>([
  "size",
  "larger",
  "smaller",
]);

export function parseMailSearchSize(value: string): number | null {
  const match = /^(0|[1-9]\d*)(k|m)?$/i.exec(value);
  if (!match) return null;

  const amount = Number(match[1]);
  const unit = match[2]?.toLowerCase();
  const multiplier = unit === "m" ? 1_000_000 : unit === "k" ? 1_000 : 1;
  const size = amount * multiplier;
  return Number.isSafeInteger(size) ? size : null;
}

export function matchesMailSearchSize(
  sizeEstimatesBytes: number | readonly (number | null)[] | null | undefined,
  operator: MailSearchSizeOperator,
  value: string,
  excluded = false,
): boolean | null {
  const threshold = parseMailSearchSize(value);
  const sizes =
    typeof sizeEstimatesBytes === "number"
      ? [sizeEstimatesBytes]
      : sizeEstimatesBytes;
  if (threshold === null || sizes == null || sizes.length === 0) return null;

  let hasUnknownMessage = false;
  for (const size of sizes) {
    if (size === null || !Number.isSafeInteger(size) || size < 0) {
      hasUnknownMessage = true;
      continue;
    }
    const matches = (() => {
      if (operator === "size") return size === threshold;
      if (operator === "larger") return size > threshold;
      return size < threshold;
    })();
    if (matches !== excluded) return true;
  }

  return hasUnknownMessage ? null : false;
}
