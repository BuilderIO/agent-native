export interface MailAdvancedSearchValues {
  from: string;
  to: string;
  subject: string;
  words: string;
  excludes: string;
  after: string;
  before: string;
  scope: string;
  size: string;
  sizeOperator: "larger" | "smaller";
  hasAttachment: boolean;
}

function literalSearchValue(value: string): string {
  if (
    /^[\p{L}\p{N}@._+][\p{L}\p{N}@._+-]*$/u.test(value) &&
    value.toUpperCase() !== "OR"
  )
    return value;
  return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

function searchWords(value: string, exclude = false): string[] {
  return (value.match(/"[^"]*"|[^\s"]+/g) ?? []).flatMap((part) => {
    const word = part.replace(/^"|"$/g, "").trim();
    if (!word) return [];
    const literal = part.startsWith('"')
      ? `"${word.replaceAll("\\", "\\\\")}"`
      : literalSearchValue(word);
    return [`${exclude ? "-" : ""}${literal}`];
  });
}

export function buildMailAdvancedSearchQuery(
  values: MailAdvancedSearchValues,
): string {
  const addressAndSubjectTerms = (["from", "to", "subject"] as const).flatMap(
    (field) => {
      const value = values[field].trim();
      return value ? [`${field}:${literalSearchValue(value)}`] : [];
    },
  );

  return [
    ...addressAndSubjectTerms,
    ...searchWords(values.words),
    ...searchWords(values.excludes, true),
    values.after && `after:${values.after.replaceAll("-", "/")}`,
    values.before && `before:${values.before.replaceAll("-", "/")}`,
    values.scope,
    values.size && `${values.sizeOperator}:${values.size}M`,
    values.hasAttachment && "has:attachment",
  ]
    .filter(Boolean)
    .join(" ");
}
