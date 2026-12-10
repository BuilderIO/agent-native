export function hasSemanticCollaborationContent(value: string): boolean {
  return (
    value
      .split(/\r?\n/)
      .filter((line) => !/^<empty-block\b[^>]*\/>$/.test(line.trim()))
      .join("\n")
      .trim().length > 0
  );
}
