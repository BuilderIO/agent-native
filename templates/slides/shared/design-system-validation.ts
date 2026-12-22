export type DesignSystemIndexingStatus = "ready" | "indexing" | "unavailable";

export function getDesignSystemIndexingStatus(
  data: unknown,
): DesignSystemIndexingStatus {
  const record =
    data && typeof data === "object" ? (data as Record<string, unknown>) : null;
  if (!record || record.source !== "builder") return "ready";

  const hasColors = record.colors && typeof record.colors === "object";
  const hasTypography =
    record.typography && typeof record.typography === "object";
  const docCount = typeof record.docCount === "number" ? record.docCount : 0;
  const hasTokens =
    record.tokenValues &&
    typeof record.tokenValues === "object" &&
    Object.keys(record.tokenValues as Record<string, unknown>).length > 0;

  if (hasColors || hasTypography || docCount > 0 || hasTokens) return "ready";
  if (record.warning) return "unavailable";
  return "indexing";
}

export function parseDesignSystemIndexingStatus(
  data: string | null | undefined,
): DesignSystemIndexingStatus {
  if (!data) return "ready";
  try {
    return getDesignSystemIndexingStatus(JSON.parse(data));
  } catch {
    return "unavailable";
  }
}
