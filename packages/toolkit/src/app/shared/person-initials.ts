/**
 * Avatar initials for a display name or, when no name is known, an email.
 * An email contributes only its local part without a `+tag`, so
 * `jane+test@example.com` reads as "J", never "JE" from the domain or tag.
 */
export function personInitials(value: string): string {
  const trimmed = value.trim();
  const base = trimmed.includes("@")
    ? ((trimmed.split("@", 1)[0] ?? "").split("+", 1)[0] ?? "")
    : trimmed;
  return (
    base
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}
