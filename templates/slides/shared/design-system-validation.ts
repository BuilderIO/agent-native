const REQUIRED_COLOR_KEYS = [
  "primary",
  "secondary",
  "accent",
  "background",
  "surface",
  "text",
  "textMuted",
];

const REQUIRED_TYPOGRAPHY_KEYS = [
  "headingFont",
  "bodyFont",
  "headingWeight",
  "bodyWeight",
];

export function validatedDesignSystemData(data: string): string {
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    throw new Error("data must be a valid JSON string");
  }
  let normalized = false;
  const missing: string[] = [];
  const record =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};

  const colors =
    record.colors && typeof record.colors === "object"
      ? (record.colors as Record<string, unknown>)
      : null;
  if (!colors) {
    missing.push("colors");
  } else {
    for (const key of REQUIRED_COLOR_KEYS) {
      if (typeof colors[key] !== "string" || !colors[key]) {
        missing.push(`colors.${key}`);
      }
    }
  }

  const typography =
    record.typography && typeof record.typography === "object"
      ? (record.typography as Record<string, unknown>)
      : null;
  if (!typography) {
    missing.push("typography");
  } else {
    for (const key of REQUIRED_TYPOGRAPHY_KEYS) {
      const field = typography[key];
      // Agents can send CSS weights as JSON numbers. The renderer reads strings.
      if (
        (key === "headingWeight" || key === "bodyWeight") &&
        typeof field === "number"
      ) {
        if (field < 1 || field > 1000) {
          throw new Error(`typography.${key} must be between 1 and 1000`);
        }
        typography[key] = String(field);
        normalized = true;
        continue;
      }
      if (typeof field !== "string" || !field) {
        missing.push(`typography.${key}`);
      }
    }
  }

  if (missing.length > 0) {
    throw new Error(
      "data is missing required design system field(s): " + missing.join(", "),
    );
  }
  return normalized ? JSON.stringify(value) : data;
}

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
