export const KEY_REFERENCE_PATTERN = String.raw`\$\{keys\.([A-Za-z0-9_-]+)\}`;

/**
 * Whether any of `values`, serialized the way an outbound request serializes
 * them, holds a `${keys.NAME}` reference that would resolve a saved key.
 */
export function referencesSavedKeys(...values: unknown[]): boolean {
  const reference = new RegExp(KEY_REFERENCE_PATTERN);
  return values.some(
    (value) =>
      value != null &&
      reference.test(typeof value === "string" ? value : JSON.stringify(value)),
  );
}
