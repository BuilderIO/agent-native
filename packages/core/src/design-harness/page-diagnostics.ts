export interface DiagnosticsOverflowEntry {
  selector: string;
  overflowPx: number;
  kind: "viewport-horizontal" | "container";
}

export interface DiagnosticsContrastEntry {
  selector: string;
  text: string;
  ratio: number;
  requiredRatio: number;
  foreground: string;
  background: string;
}

/** Text whose contrast has no single answer, reported instead of passing. */
export interface DiagnosticsUnmeasuredContrastEntry {
  selector: string;
  text: string;
  reason: "background-image" | "unresolved-color";
}

export interface DiagnosticsZeroSizeEntry {
  selector: string;
  reason: "zero-size" | "off-screen";
}

export interface DiagnosticsBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DiagnosticsClippedText {
  nodeId: string | null;
  selector: string;
  bounds: DiagnosticsBounds;
  clippedBy: string;
  clippedPx: { left: number; right: number; top: number; bottom: number };
}

export interface DiagnosticsTargetBounds {
  nodeId: string;
  status: "resolved" | "missing" | "ambiguous";
  bounds: DiagnosticsBounds | null;
}

/**
 * Measures a rendered page for layout and legibility defects: clipped text,
 * horizontal and container overflow, low-contrast text, broken images, and
 * zero-size or off-screen text. `targetNodeIds` resolve by
 * `data-agent-native-node-id` or `id`; each reports `resolved` with its
 * bounds, or `missing` or `ambiguous` with `bounds: null`. Text whose contrast
 * cannot be measured (an image or gradient shows through, or a color the
 * browser cannot resolve) lands in `unmeasuredContrastText`.
 *
 * Pass the function itself to `page.evaluate` (Playwright or Puppeteer), which
 * serializes it with `Function#toString()` and runs it in the page. Its body
 * must not reference anything outside it, so keep every helper inside.
 *
 * Bundlers with esbuild `keepNames` (tsx, for one) inject `__name()` calls into
 * the serialized source. Define `globalThis.__name ??= (fn) => fn` in the page
 * before evaluating, e.g. with `page.addInitScript` or `evaluateOnNewDocument`.
 */
export function collectPageDiagnostics(targetNodeIds: string[]): {
  clippedText: DiagnosticsClippedText[];
  targets: DiagnosticsTargetBounds[];
  documentWidthPx: number;
  documentHeightPx: number;
  horizontalOverflowPx: number;
  overflowingElements: DiagnosticsOverflowEntry[];
  lowContrastText: DiagnosticsContrastEntry[];
  unmeasuredContrastText: DiagnosticsUnmeasuredContrastEntry[];
  brokenImages: string[];
  zeroSizeOrOffscreen: DiagnosticsZeroSizeEntry[];
} {
  function describeSelector(el: Element): string {
    if (el.id) return `#${el.id}`;
    const nodeId = el.getAttribute("data-agent-native-node-id");
    if (nodeId) return `[data-agent-native-node-id="${nodeId}"]`;
    const cls = (el.getAttribute("class") || "").trim().split(/\s+/)[0];
    return cls
      ? `${el.tagName.toLowerCase()}.${cls}`
      : el.tagName.toLowerCase();
  }

  function relativeLuminance(r: number, g: number, b: number): number {
    const channel = (v: number) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  }

  type Rgb = [number, number, number];
  type Rgba = [number, number, number, number];
  function contrastRatio(fg: Rgb, bg: Rgb): number {
    const l1 = relativeLuminance(fg[0], fg[1], fg[2]) + 0.05;
    const l2 = relativeLuminance(bg[0], bg[1], bg[2]) + 0.05;
    return l1 > l2 ? l1 / l2 : l2 / l1;
  }

  // Computed colors keep the author's color space (oklch, color(), lab), so
  // let a canvas convert them to sRGB rather than parsing each syntax.
  let colorContext: CanvasRenderingContext2D | null | undefined;
  function readColor(color: string): Rgba | null {
    if (colorContext === undefined) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      colorContext = canvas.getContext("2d", { willReadFrequently: true });
    }
    const ctx = colorContext;
    if (!ctx) return null;
    // An unparseable fillStyle is ignored silently; two different sentinels
    // tell that apart from a color that happens to equal one of them.
    // guard:allow-raw-color — Canvas parse sentinels, never rendered.
    const parses = ["#010203", "#040506"].some((sentinel) => {
      ctx.fillStyle = sentinel;
      ctx.fillStyle = color;
      return ctx.fillStyle !== sentinel;
    });
    if (!parses) return null;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillRect(0, 0, 1, 1);
    const { data } = ctx.getImageData(0, 0, 1, 1);
    const [r, g, b, a] = [data.at(0), data.at(1), data.at(2), data.at(3)];
    if (
      r === undefined ||
      g === undefined ||
      b === undefined ||
      a === undefined
    )
      return null;
    return [r, g, b, a / 255];
  }

  // Text and ancestor backgrounds repeat a few theme colors across the page;
  // each canvas readback is synchronous.
  const resolvedColors = new Map<string, Rgba | null>();
  function resolveColor(color: string): Rgba | null {
    if (!resolvedColors.has(color)) resolvedColors.set(color, readColor(color));
    return resolvedColors.get(color) ?? null;
  }

  // Straight-alpha source-over.
  function over(top: Rgba, below: Rgba): Rgba {
    const a = top[3] + below[3] * (1 - top[3]);
    if (a === 0) return [0, 0, 0, 0];
    const mix = (t: number, b: number) =>
      (t * top[3] + b * below[3] * (1 - top[3])) / a;
    return [
      mix(top[0], below[0]),
      mix(top[1], below[1]),
      mix(top[2], below[2]),
      a,
    ];
  }

  // Paints the text pixel and the bare background pixel up the ancestor chain
  // the way the page composites them: under each ancestor's own pixel sits
  // its background color, its `opacity` fades the whole group, and the white
  // canvas default ends it. A background image or gradient showing through
  // has no single color, so the element is not measured.
  function composite(
    el: Element,
    text: Rgba,
  ): { fg: Rgb; bg: Rgb } | DiagnosticsUnmeasuredContrastEntry["reason"] {
    let fg = text;
    let bg: Rgba = [0, 0, 0, 0];
    for (let node: Element | null = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      // The text pixel is at least as opaque as the background pixel, so an
      // opaque background pixel hides everything beneath both.
      if (bg[3] < 1) {
        if (style.backgroundImage !== "none") return "background-image";
        const color = resolveColor(style.backgroundColor);
        if (!color) return "unresolved-color";
        fg = over(fg, color);
        bg = over(bg, color);
      }
      const opacity = Number(style.opacity);
      fg = [fg[0], fg[1], fg[2], fg[3] * opacity];
      bg = [bg[0], bg[1], bg[2], bg[3] * opacity];
    }
    const white: Rgba = [255, 255, 255, 1];
    const [fr, fgr, fb] = over(fg, white);
    const [br, bgr, bb] = over(bg, white);
    return { fg: [fr, fgr, fb], bg: [br, bgr, bb] };
  }

  function cssRgb([r, g, b]: Rgb): string {
    // guard:allow-raw-color — Report the measured page color in the contrast diagnostic.
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  }

  function bounds({ x, y, width, height }: DOMRect): DiagnosticsBounds {
    return { x, y, width, height };
  }

  // A text range can exceed its own element even when no child box overflows.
  function clipping(
    el: HTMLElement,
    nodeId: string | null,
  ): DiagnosticsClippedText | undefined {
    const textNodes = Array.from(el.childNodes).filter(
      (child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim(),
    );
    if (!textNodes.length) return;
    let checkX = true;
    let checkY = true;
    for (
      let parent: HTMLElement | null = el;
      parent;
      parent = parent.parentElement
    ) {
      const style = getComputedStyle(parent);
      if (style.display === "inline") continue;
      // Scrollable content beyond the scrollport is still reachable.
      if (/^(auto|scroll)$/.test(style.overflowX)) checkX = false;
      if (/^(auto|scroll)$/.test(style.overflowY)) checkY = false;
      if (!checkX && !checkY) return;
      // Ellipsis truncates the inline axis and line-clamp the block axis on
      // purpose; either still lets an ancestor cut the other axis. An engine
      // without line-clamp reports it as empty.
      const lineClamp = style.getPropertyValue("-webkit-line-clamp");
      const x =
        checkX &&
        /^(hidden|clip)$/.test(style.overflowX) &&
        style.textOverflow !== "ellipsis";
      const y =
        checkY &&
        /^(hidden|clip)$/.test(style.overflowY) &&
        !(lineClamp && lineClamp !== "none");
      if (!x && !y) continue;
      const box = parent.getBoundingClientRect();
      // Screen-reader-only text is clipped to a pixel on purpose.
      if (box.width <= 1 || box.height <= 1 || style.clip !== "auto") return;
      const range = document.createRange();
      for (const text of textNodes) {
        range.selectNodeContents(text);
        const rect = range.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        // Wholly outside the box is a closed drawer or collapsed panel; only
        // text cut partway is lost.
        const hiddenX =
          x && (rect.left >= box.right - 1 || rect.right <= box.left + 1);
        const hiddenY =
          y && (rect.top >= box.bottom - 1 || rect.bottom <= box.top + 1);
        if (hiddenX || hiddenY) return;
        const clippedPx = {
          left: x ? Math.max(0, Math.round(box.left - rect.left)) : 0,
          right: x ? Math.max(0, Math.round(rect.right - box.right)) : 0,
          top: y ? Math.max(0, Math.round(box.top - rect.top)) : 0,
          bottom: y ? Math.max(0, Math.round(rect.bottom - box.bottom)) : 0,
        };
        if (Math.max(...Object.values(clippedPx)) > 1) {
          return {
            nodeId,
            selector: describeSelector(el),
            bounds: bounds(rect),
            clippedBy: describeSelector(parent),
            clippedPx,
          };
        }
      }
    }
  }

  function inHorizontalScroller(el: Element): boolean {
    for (
      let parent = el.parentElement;
      parent && parent !== document.body;
      parent = parent.parentElement
    ) {
      if (
        parent.clientWidth > 0 &&
        parent.scrollWidth > parent.clientWidth &&
        /^(auto|scroll)$/.test(getComputedStyle(parent).overflowX)
      )
        return true;
    }
    return false;
  }

  // A closed drawer parked wholly outside an overflow-hidden ancestor can't be
  // seen or scrolled to, so it isn't overflow. Content only partly cut off
  // still is.
  function parkedOffCanvas(el: Element, rect: DOMRect): boolean {
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
      if (!/^(hidden|clip)$/.test(getComputedStyle(parent).overflowX)) continue;
      const box = parent.getBoundingClientRect();
      if (rect.left >= box.right - 1 || rect.right <= box.left + 1) return true;
    }
    return false;
  }

  const docWidth = document.documentElement.scrollWidth;
  const docHeight = document.documentElement.scrollHeight;
  // innerWidth counts a classic vertical scrollbar's gutter, which content
  // can't use without overflowing.
  const viewportWidth = document.documentElement.clientWidth;
  const horizontalOverflowPx = Math.max(0, docWidth - viewportWidth);

  const overflowingElements: DiagnosticsOverflowEntry[] = [];
  const lowContrastText: DiagnosticsContrastEntry[] = [];
  const unmeasuredContrastText: DiagnosticsUnmeasuredContrastEntry[] = [];
  const brokenImages: string[] = [];
  const zeroSizeOrOffscreen: DiagnosticsZeroSizeEntry[] = [];

  const clippedText: DiagnosticsClippedText[] = [];
  const targets: DiagnosticsTargetBounds[] = [...new Set(targetNodeIds)].map(
    (nodeId) => ({
      nodeId,
      status: "missing",
      bounds: null,
    }),
  );
  const byId = new Map(targets.map((target) => [target.nodeId, target]));
  const all = Array.from(document.querySelectorAll<HTMLElement>("body *"));

  // Imagery painted outside the text's ancestor chain (an absolutely
  // positioned hero image, say) is not in the composite model, so text over
  // it is reported unmeasured rather than measured against the wrong color.
  const paintedImagery = all
    .filter(
      (el) =>
        /^(IMG|VIDEO|CANVAS|IFRAME|OBJECT|EMBED)$/.test(el.tagName) ||
        (el instanceof SVGSVGElement && !el.ownerSVGElement) ||
        getComputedStyle(el).backgroundImage !== "none",
    )
    .map((el) => ({ el, rect: el.getBoundingClientRect() }));
  function overImagery(el: Element): boolean {
    // Imagery outside the text's nearest opaque background (a hero image
    // under a white card) is covered by it.
    let backdrop: Element | null = el;
    while (
      backdrop &&
      resolveColor(getComputedStyle(backdrop).backgroundColor)?.[3] !== 1
    )
      backdrop = backdrop.parentElement;
    // Imagery beside the glyphs, under the empty rest of a wide block, leaves
    // the text measurable.
    const range = document.createRange();
    const glyphs = Array.from(el.childNodes)
      .filter(
        (node): node is Text => node instanceof Text && !!node.data.trim(),
      )
      .map((node) => {
        range.selectNodeContents(node);
        return range.getBoundingClientRect();
      });
    return paintedImagery.some(
      (image) =>
        (!backdrop || backdrop.contains(image.el)) &&
        !image.el.contains(el) &&
        !el.contains(image.el) &&
        glyphs.some(
          (rect) =>
            Math.min(rect.right, image.rect.right) -
              Math.max(rect.left, image.rect.left) >
              1 &&
            Math.min(rect.bottom, image.rect.bottom) -
              Math.max(rect.top, image.rect.top) >
              1,
        ),
    );
  }
  let overflowCount = 0;
  let contrastCount = 0;
  let zeroSizeCount = 0;
  const MAX_FINDINGS_PER_KIND = 25;

  for (const el of all) {
    const rect = el.getBoundingClientRect();
    const nodeId =
      el.getAttribute("data-agent-native-node-id") || el.id || null;
    const target = nodeId && byId.get(nodeId);
    if (target) {
      target.status = target.status === "missing" ? "resolved" : "ambiguous";
      target.bounds = target.status === "resolved" ? bounds(rect) : null;
    }
    // Measure the SVG viewport as a layout box. Geometry inside its viewBox
    // can intentionally extend beyond the visible crop.
    if (el instanceof SVGElement && el.ownerSVGElement) continue;
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))
      continue;
    if (
      clippedText.length < MAX_FINDINGS_PER_KIND &&
      el instanceof HTMLElement &&
      rect.width &&
      rect.height
    ) {
      const finding = clipping(el, nodeId);
      if (finding) clippedText.push(finding);
    }

    const parked =
      overflowCount < MAX_FINDINGS_PER_KIND && parkedOffCanvas(el, rect);
    if (
      overflowCount < MAX_FINDINGS_PER_KIND &&
      !parked &&
      rect.right > viewportWidth + 1 &&
      rect.width > 0 &&
      !inHorizontalScroller(el)
    ) {
      overflowingElements.push({
        selector: describeSelector(el),
        overflowPx: Math.round(rect.right - viewportWidth),
        kind: "viewport-horizontal",
      });
      overflowCount++;
    } else if (
      overflowCount < MAX_FINDINGS_PER_KIND &&
      !parked &&
      el.parentElement
    ) {
      const parentRect = el.parentElement.getBoundingClientRect();
      const allowsOverflow = /^(auto|scroll|visible)$/.test(
        getComputedStyle(el.parentElement).overflowX,
      );
      if (
        !allowsOverflow &&
        rect.width > 0 &&
        rect.right - parentRect.right > 4
      ) {
        overflowingElements.push({
          selector: describeSelector(el),
          overflowPx: Math.round(rect.right - parentRect.right),
          kind: "container",
        });
        overflowCount++;
      }
    }

    if (zeroSizeCount < MAX_FINDINGS_PER_KIND) {
      if (el.children.length === 0 && el.textContent.trim()) {
        if (rect.width === 0 || rect.height === 0) {
          zeroSizeOrOffscreen.push({
            selector: describeSelector(el),
            reason: "zero-size",
          });
          zeroSizeCount++;
        } else if (
          rect.right + window.scrollX < 0 ||
          rect.bottom + window.scrollY < 0 ||
          rect.left > viewportWidth + docWidth
        ) {
          zeroSizeOrOffscreen.push({
            selector: describeSelector(el),
            reason: "off-screen",
          });
          zeroSizeCount++;
        }
      }
    }

    if (
      contrastCount < MAX_FINDINGS_PER_KIND ||
      unmeasuredContrastText.length < MAX_FINDINGS_PER_KIND
    ) {
      // An icon can be a sibling of the button's label. Measure text owned
      // by this element without attributing descendant labels to it.
      const label = Array.from(el.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join("")
        .trim();
      // Text a pixel or less across is screen-reader-only, never seen.
      if (label.length >= 2 && rect.width > 1 && rect.height > 1) {
        const style = getComputedStyle(el);
        const text = resolveColor(style.color);
        const measured = !text
          ? "unresolved-color"
          : overImagery(el)
            ? "background-image"
            : composite(el, text);
        // Transparent text is painted another way (background-clip: text),
        // so it is never low contrast against its own background.
        const transparent = text?.[3] === 0;
        if (typeof measured === "string") {
          if (unmeasuredContrastText.length < MAX_FINDINGS_PER_KIND) {
            unmeasuredContrastText.push({
              selector: describeSelector(el),
              text: label.slice(0, 60),
              reason: measured,
            });
          }
        } else if (!transparent && contrastCount < MAX_FINDINGS_PER_KIND) {
          const { fg, bg } = measured;
          const ratio = contrastRatio(fg, bg);
          const fontSizePx = Number.parseFloat(style.fontSize || "16");
          const fontWeight = Number.parseInt(style.fontWeight || "400", 10);
          const isLarge =
            fontSizePx >= 24 || (fontSizePx >= 18.66 && fontWeight >= 700);
          const required = isLarge ? 3 : 4.5;
          if (ratio < required) {
            lowContrastText.push({
              selector: describeSelector(el),
              text: label.slice(0, 60),
              ratio: Math.round(ratio * 100) / 100,
              requiredRatio: required,
              foreground: cssRgb(fg),
              background: cssRgb(bg),
            });
            contrastCount++;
          }
        }
      }
    }
  }

  for (const img of Array.from(document.querySelectorAll("img"))) {
    if (
      !(img as HTMLImageElement).complete ||
      (img as HTMLImageElement).naturalWidth === 0
    ) {
      brokenImages.push(img.getAttribute("src") || describeSelector(img));
    }
  }

  return {
    targets,
    clippedText,
    documentWidthPx: docWidth,
    documentHeightPx: docHeight,
    horizontalOverflowPx,
    overflowingElements,
    lowContrastText,
    unmeasuredContrastText,
    brokenImages,
    zeroSizeOrOffscreen,
  };
}

export type PageDiagnostics = ReturnType<typeof collectPageDiagnostics>;
