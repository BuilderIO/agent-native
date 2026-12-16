export const SAMPLE_LABELS = [
  { id: "sample-projects", name: "Projects", type: "user" },
] as const;

export function sampleLabelIdsForQuery(query: string): string[] | null {
  const match = /^label:(?:"((?:[^"\\]|\\.)*)"|(\S+))$/i.exec(query.trim());
  if (!match) return null;
  const wanted = (match[1]?.replace(/\\(.)/g, "$1") ?? match[2] ?? "")
    .trim()
    .toLowerCase();
  return SAMPLE_LABELS.filter(
    (label) =>
      label.id.toLowerCase() === wanted || label.name.toLowerCase() === wanted,
  ).map((label) => label.id);
}
