export function homeGreetingName(
  name: string | null | undefined,
): string | null {
  const first = name?.trim().split(/\s+/)[0] ?? "";
  if (!first || first.includes("@")) return null;
  return first;
}
