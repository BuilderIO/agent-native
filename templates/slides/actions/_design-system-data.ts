import { fail } from "@agent-native/core/action";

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

function invalid(message: string): never {
  fail(message, { errorCode: "invalid_design_system" });
}

export function parseDesignSystemJson(
  field: "assets" | "data",
  input: string,
): unknown {
  try {
    return JSON.parse(input);
  } catch {
    invalid(`${field} must be a valid JSON string`);
  }
}

export function validatedDesignSystemData(data: string): string {
  const value = parseDesignSystemJson("data", data);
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
          invalid(`typography.${key} must be between 1 and 1000`);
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
    invalid(
      "data is missing required design system field(s): " + missing.join(", "),
    );
  }
  return normalized ? JSON.stringify(value) : data;
}
