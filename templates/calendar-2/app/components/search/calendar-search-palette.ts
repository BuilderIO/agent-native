import { jch } from "d3-cam02";

const palettes = new Map<
  string,
  {
    lightPrimary: string;
    lightSecondary: string;
    darkPrimary: string;
    darkSecondary: string;
  }
>();

export function searchCalendarPalette(hex: string) {
  const color = hex.toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(color)) return null;
  const cached = palettes.get(color);
  if (cached) return cached;
  const { J, C, h } = jch(color);
  const palette = {
    lightPrimary: jch(J * 0.97, C * 1.1, h).toString(),
    lightSecondary: jch(95, C * 0.4, h).toString(),
    darkPrimary: jch(J * 1.03, C, h).toString(),
    darkSecondary: jch(20, C * 0.4, h).toString(),
  };
  if (palettes.size >= 256) palettes.delete(palettes.keys().next().value!);
  palettes.set(color, palette);
  return palette;
}
