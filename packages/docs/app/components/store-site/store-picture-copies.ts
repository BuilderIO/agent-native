/** From an 80 px preview to a full-width picture on a sharp screen. */
export const copyWidths = [240, 640, 1200, 1920] as const;

const folder = "/store-preview/small/";
const pictures =
  /^\/store-preview\/((?:apps|guides|interfaces|mods|samples|workflows)\/[^?]+\.(?:webp|png))(\?.*)?$/;

/** Where a picture's smaller copy is. scripts/build-picture-copies.ts makes them. */
export function pictureCopy(src: string, width: number) {
  const [, file, version = ""] = pictures.exec(src) ?? [];
  if (!file) return undefined;
  return `${folder}${width}/${file.replace(/\.webp$/, "")}.webp${version}`;
}

/**
 * The copies a browser picks from, with the picture itself as the largest.
 * Only a finished build has them. Dev and tests show the picture itself.
 */
export function pictureCopies(
  src: string | undefined,
  /** Leave it out when it isn't known. The build never enlarges a copy. */
  width = 2400,
  built = import.meta.env.PROD,
) {
  if (!built || !src || !pictureCopy(src, width)) return undefined;
  const widths = copyWidths.filter((size) => size < width);
  const largest = widths.at(-1) ?? 0;
  const copies = widths.map((size) => `${pictureCopy(src, size)} ${size}w`);
  // A picture barely larger than its largest copy adds size, not sharpness.
  if (width > largest * 1.1) copies.push(`${src} ${width}w`);
  return copies.join(", ");
}
