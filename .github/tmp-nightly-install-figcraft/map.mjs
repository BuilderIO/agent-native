// What the canvas looks like, in letters, so that a mismatch can be read from the log alone.
// G C P V T are the five cards, N the navy frame, "." the light page, "?" anything else.
const known = [
  ["G", [255, 205, 50]],
  ["C", [252, 78, 65]],
  ["P", [230, 55, 166]],
  ["V", [120, 60, 240]],
  ["T", [18, 202, 171]],
  ["N", [23, 30, 57]],
];
function letter(r, g, b) {
  if (Math.min(r, g, b) >= 205 && Math.max(r, g, b) - Math.min(r, g, b) <= 24)
    return ".";
  let best = "?",
    least = 75;
  for (const [name, [x, y, z]] of known) {
    const light =
      name === "N"
        ? 1
        : Math.min(1.12, Math.max(0.6, Math.max(r, g, b) / Math.max(x, y, z)));
    const away =
      Math.abs(r - x * light) +
      Math.abs(g - y * light) +
      Math.abs(b - z * light);
    if (away < least) [least, best] = [away, name];
  }
  return best;
}
export function picture({ w, h, rgba }, columns = 48, rows = 32) {
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, column) => {
      const x = Math.floor(((column + 0.5) * w) / columns),
        y = Math.floor(((row + 0.5) * h) / rows),
        i = (y * w + x) * 4;
      return letter(rgba[i], rgba[i + 1], rgba[i + 2]);
    }).join(""),
  );
}
// Share of canvas pixels that differ from the flat picture.
export function changed(before, after) {
  let n = 0;
  for (let i = 0; i < after.rgba.length; i += 4)
    if (
      Math.abs(before.rgba[i] - after.rgba[i]) +
        Math.abs(before.rgba[i + 1] - after.rgba[i + 1]) +
        Math.abs(before.rgba[i + 2] - after.rgba[i + 2]) >
      12
    )
      n++;
  return Number(((n * 4) / after.rgba.length).toFixed(4));
}
