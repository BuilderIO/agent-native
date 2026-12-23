export const MAX_UPLOAD_FILES_PER_REQUEST = 20;
export const MAX_TOTAL_EXTRACTED_TEXT_CHARS = 120_000;

export function capExtractedUploadText<
  T extends { textContent?: string; textTruncated?: boolean },
>(files: readonly T[]): T[] {
  let remaining = MAX_TOTAL_EXTRACTED_TEXT_CHARS;
  return files.map((file) => {
    const text = file.textContent;
    if (!text) return file;
    if (text.length <= remaining) {
      remaining -= text.length;
      return file;
    }
    const textContent = text.slice(0, remaining);
    remaining = 0;
    return { ...file, textContent, textTruncated: true };
  });
}
