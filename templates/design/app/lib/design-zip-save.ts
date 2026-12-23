export type SaveFilePicker = (options: {
  suggestedName: string;
  types: { description: string; accept: Record<string, string[]> }[];
}) => Promise<FileSystemFileHandle>;

export function getZipSavePicker() {
  if (typeof window === "undefined" || window.self !== window.top) return;
  const host = window as Window & { showSaveFilePicker?: SaveFilePicker };
  if (typeof host.showSaveFilePicker !== "function") return;
  return host.showSaveFilePicker.bind(host);
}

export async function saveDesignZip({
  picker,
  suggestedName,
  createZip,
  download,
}: {
  picker?: SaveFilePicker | undefined;
  suggestedName: string;
  createZip: () => Promise<{ zipBase64: string; filename?: string }>;
  download: (blob: Blob, filename: string) => void;
}) {
  let file: FileSystemFileHandle | undefined;
  if (picker) {
    try {
      file = await picker({
        suggestedName,
        types: [
          { description: "ZIP", accept: { "application/zip": [".zip"] } },
        ],
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError")
        return "cancelled";
      throw error;
    }
  }

  const { zipBase64, filename } = await createZip();
  const binary = window.atob(zipBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: "application/zip" });
  if (file) {
    const writable = await file.createWritable();
    await writable.write(blob);
    await writable.close();
  } else {
    download(blob, filename || suggestedName);
  }
  return "saved";
}
