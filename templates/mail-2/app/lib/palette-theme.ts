export const PALETTES = ["snow", "carbon"] as const;

export type Palette = (typeof PALETTES)[number];

export const PALETTE_STORAGE_KEY = "mail-palette";
export const PALETTE_ATTRIBUTE = "data-mail-palette";

export const PALETTE_BASE_MODE = {
  snow: "light",
  carbon: "dark",
} as const satisfies Record<Palette, "light" | "dark">;

export function isPalette(value: unknown): value is Palette {
  return PALETTES.includes(value as Palette);
}

export function readStoredPalette(storage: Pick<Storage, "getItem">) {
  const stored = storage.getItem(PALETTE_STORAGE_KEY);
  return isPalette(stored) ? stored : null;
}

export function applyPalette(
  root: HTMLElement,
  palette: Palette | null,
  storage: Pick<Storage, "setItem" | "removeItem">,
) {
  if (palette) root.setAttribute(PALETTE_ATTRIBUTE, palette);
  else root.removeAttribute(PALETTE_ATTRIBUTE);
  if (palette) storage.setItem(PALETTE_STORAGE_KEY, palette);
  else storage.removeItem(PALETTE_STORAGE_KEY);
}

export function getPaletteInitScript() {
  return `(()=>{const p=localStorage.getItem(${JSON.stringify(PALETTE_STORAGE_KEY)});if(p==="snow"||p==="carbon")document.documentElement.setAttribute(${JSON.stringify(PALETTE_ATTRIBUTE)},p)})()`;
}
