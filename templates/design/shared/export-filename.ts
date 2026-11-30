const MAX_EXPORT_BASE_NAME_LENGTH = 80;

export function safeExportBaseName(title: string | null | undefined): string {
  const safe = Array.from(
    (title ?? "")
      .normalize("NFC")
      .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, ""),
  )
    .slice(0, MAX_EXPORT_BASE_NAME_LENGTH)
    .join("")
    .replace(/-$/, "");
  return safe || "design";
}
