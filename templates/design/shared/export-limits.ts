export const MAX_EXPORT_TOTAL_BYTES = 100 * 1024 * 1024;
export const MAX_EXPORT_RESOURCE_BYTES = 25 * 1024 * 1024;
export const MAX_EXPORT_RESOURCES = 256;
export const MAX_EXPORT_REQUEST_BYTES =
  Math.ceil((MAX_EXPORT_TOTAL_BYTES * 4) / 3) + 8 * 1024 * 1024;
export const MAX_EXPORT_STREAMED_PNG_BYTES = 20_000_000;

export const EXPORT_RENDER_MAX_SIDE = 16_384;
export const EXPORT_RENDER_MAX_PIXELS = 64 * 1024 * 1024;
export const EXPORT_EMBEDDED_IMAGE_MAX_PIXELS = 32 * 1024 * 1024;

export function fitsExportRaster(
  width: number,
  height: number,
  scale: number,
): boolean {
  const rasterWidth = Math.ceil(width * scale);
  const rasterHeight = Math.ceil(height * scale);
  return (
    rasterWidth <= EXPORT_RENDER_MAX_SIDE &&
    rasterHeight <= EXPORT_RENDER_MAX_SIDE &&
    rasterWidth * rasterHeight <= EXPORT_RENDER_MAX_PIXELS
  );
}

export const EXPORT_STAGED_UPLOAD_PURPOSE = "design-export";
export const EXPORT_RESOURCE_PLACEHOLDER_PREFIX = "https://export.invalid/r/";
export const EXPORT_RESOURCE_KEY_PATTERN = /^[a-z0-9]{1,16}$/;

export function exportResourcePlaceholder(key: string): string {
  return EXPORT_RESOURCE_PLACEHOLDER_PREFIX + key;
}

export function exportResourceKeyFromUrl(url: string): string | null {
  if (!url.startsWith(EXPORT_RESOURCE_PLACEHOLDER_PREFIX)) return null;
  const [key = ""] = url
    .slice(EXPORT_RESOURCE_PLACEHOLDER_PREFIX.length)
    .split(/[?#]/, 1);
  return EXPORT_RESOURCE_KEY_PATTERN.test(key) ? key : null;
}

export type ExportResourceReference =
  | { key: string; ownedUrl: string }
  | { key: string; handle: string };
