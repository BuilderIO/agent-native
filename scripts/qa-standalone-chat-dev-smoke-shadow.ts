const computedColor = /[\w-]+\([^()]*\)/u;
const black =
  /^(?:rgba?\(|color\((?:srgb(?:-linear)?|display-p3)\s+)\s*0(?:,\s*|\s+)0(?:,\s*|\s+)0(?=[\s,/)])/u;

export function nonBlackBlurLayers(computedBoxShadow: string): string[] {
  if (computedBoxShadow === "none") return [];

  return computedBoxShadow.split(/,\s*(?![^()]*\))/u).filter((layer) => {
    const color = layer.match(computedColor)?.[0];
    const [, , blurRadius] = layer
      .replace(computedColor, "")
      .replace(/\binset\b/u, "")
      .trim()
      .split(/\s+/u);
    return blurRadius !== "0px" && (color === undefined || !black.test(color));
  });
}
