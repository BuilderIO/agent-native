type Rgba = [number, number, number, number];

export type ColorOverrideEntry = {
  color: string;
  colorPriority: string;
  fill: string;
  fillPriority: string;
};

function luminance([red, green, blue]: Rgba) {
  const linear = (value: number) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

function contrast(first: Rgba, second: Rgba) {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function over([r, g, b, alpha]: Rgba, [baseR, baseG, baseB]: Rgba): Rgba {
  return [
    r * alpha + baseR * (1 - alpha),
    g * alpha + baseG * (1 - alpha),
    b * alpha + baseB * (1 - alpha),
    1,
  ];
}

function colorReader() {
  const colors = new Map<string, Rgba | null>();
  let canvas: OffscreenCanvasRenderingContext2D | null | undefined;
  return (value: string): Rgba | null => {
    if (colors.has(value)) return colors.get(value) ?? null;
    const match =
      /^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/.exec(
        value,
      );
    let rgba: Rgba | null = null;
    if (match) {
      rgba = [
        Number(match[1]) / 255,
        Number(match[2]) / 255,
        Number(match[3]) / 255,
        Number(match[4] ?? 1),
      ];
    } else if (
      value &&
      typeof OffscreenCanvas !== "undefined" &&
      CSS.supports("color", value)
    ) {
      canvas ??= new OffscreenCanvas(1, 1).getContext("2d", {
        willReadFrequently: true,
      });
      if (canvas) {
        canvas.clearRect(0, 0, 1, 1);
        canvas.fillStyle = value;
        canvas.fillRect(0, 0, 1, 1);
        const [red, green, blue, alpha] = canvas.getImageData(0, 0, 1, 1).data;
        if (
          red !== undefined &&
          green !== undefined &&
          blue !== undefined &&
          alpha !== undefined
        )
          rgba = [red / 255, green / 255, blue / 255, alpha / 255];
      }
    }
    colors.set(value, rgba);
    return rgba;
  };
}

export function reconcileMessageContrast(
  body: HTMLElement,
  host: HTMLElement,
  dark: boolean,
  overrides: Map<HTMLElement, ColorOverrideEntry>,
) {
  for (const [element, original] of overrides) {
    element.style.setProperty("color", original.color, original.colorPriority);
    element.style.setProperty(
      "-webkit-text-fill-color",
      original.fill,
      original.fillPriority,
    );
  }
  overrides.clear();

  const parseColorChannels = colorReader();
  const black: Rgba = [0, 0, 0, 1];
  const white: Rgba = [1, 1, 1, 1];
  const surface = new Map<Element, Rgba | null>();
  const backgroundFor = (element: Element | null): Rgba | null => {
    if (!element) return dark ? black : white;
    if (surface.has(element)) return surface.get(element) ?? null;
    const style = getComputedStyle(element);
    const color = parseColorChannels(style.backgroundColor);
    const parent =
      element.parentElement ??
      (element.getRootNode() instanceof ShadowRoot ? host : null);
    let background = null;
    if (!style.backgroundImage || style.backgroundImage === "none") {
      if (color?.[3] === 1) background = color;
      else {
        const base = backgroundFor(parent);
        background = base && color ? over(color, base) : base;
      }
    }
    surface.set(element, background);
    return background;
  };

  const textParents = new Set<HTMLElement>();
  const walker = body.ownerDocument.createTreeWalker(
    body,
    NodeFilter.SHOW_TEXT,
  );
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const parent = node.parentElement;
    if (
      node.textContent?.trim() &&
      parent instanceof HTMLElement &&
      !parent.closest("style, script")
    )
      textParents.add(parent);
  }

  const fallbackColor = getComputedStyle(host.parentElement ?? host).color;
  const fallback = parseColorChannels(fallbackColor);
  const orderedParents = [...textParents].sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
  const candidates = orderedParents.map((element) => {
    const style = getComputedStyle(element);
    const color = style.color;
    const fill = style.getPropertyValue("-webkit-text-fill-color");
    return { element, color, fill, background: backgroundFor(element) };
  });
  for (const { element, color, fill, background } of candidates) {
    if (!background) continue;
    const foreground = parseColorChannels(fill || color);
    if (!foreground) continue;
    const channels = foreground.slice(0, 3);
    if (Math.max(...channels) - Math.min(...channels) > 0.13) continue;
    const readable = contrast(over(foreground, background), background) >= 4.5;
    if (readable) {
      let parent = element.parentElement;
      while (parent && !overrides.has(parent)) parent = parent.parentElement;
      if (!parent) continue;
      const inherited = getComputedStyle(element);
      if (
        (inherited.getPropertyValue("-webkit-text-fill-color") ||
          inherited.color) === (fill || color)
      )
        continue;
    }
    const replacement = readable
      ? fill || color
      : fallback && contrast(fallback, background) >= 4.5
        ? fallbackColor
        : luminance(background) > 0.179
          ? "black"
          : "white";
    overrides.set(element, {
      color: element.style.getPropertyValue("color"),
      colorPriority: element.style.getPropertyPriority("color"),
      fill: element.style.getPropertyValue("-webkit-text-fill-color"),
      fillPriority: element.style.getPropertyPriority(
        "-webkit-text-fill-color",
      ),
    });
    element.style.setProperty("color", replacement, "important");
    if (fill)
      element.style.setProperty(
        "-webkit-text-fill-color",
        replacement,
        "important",
      );
  }
}
