// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import {
  EDITOR_CHROME_OVERLAY_SELECTOR,
  PDF_MIN_PRINT_RASTER_SCALE,
  buildStaticForeignObjectSvg,
  computeExportCropBox,
  createMultiPageRasterPdf,
  createSinglePageRasterPdf,
  getExportCompositeBounds,
  resolveRasterExportScale,
  unionExportCropRects,
} from "./export-capture";

function must<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("expected a value");
  return value;
}

describe("computeExportCropBox (selected-frame image export)", () => {
  it("scales a document-space rect into canvas pixels", () => {
    expect(
      computeExportCropBox(
        800,
        1200,
        { x: 100, y: 200, width: 300, height: 150 },
        2,
      ),
    ).toEqual({ sx: 200, sy: 400, sw: 600, sh: 300 });
  });

  it("keeps document coordinates as-is at scale 1", () => {
    expect(
      computeExportCropBox(
        400,
        400,
        { x: 10, y: 20, width: 30, height: 40 },
        1,
      ),
    ).toEqual({ sx: 10, sy: 20, sw: 30, sh: 40 });
  });

  it("clamps a rect that overflows the canvas to the remaining area", () => {
    expect(
      computeExportCropBox(
        500,
        500,
        { x: 400, y: 400, width: 300, height: 300 },
        1,
      ),
    ).toEqual({ sx: 400, sy: 400, sw: 100, sh: 100 });
  });

  it("clips a selection that starts above or left of the document", () => {
    expect(
      computeExportCropBox(
        500,
        500,
        { x: -20, y: -10, width: 70, height: 50 },
        2,
      ),
    ).toEqual({ sx: 0, sy: 0, sw: 100, sh: 80 });
  });

  it("returns null when the rect starts past the canvas edge", () => {
    expect(
      computeExportCropBox(
        500,
        500,
        { x: 600, y: 0, width: 100, height: 100 },
        1,
      ),
    ).toBeNull();
  });

  it("returns null for a zero-size selection", () => {
    expect(
      computeExportCropBox(500, 500, { x: 10, y: 10, width: 0, height: 50 }, 1),
    ).toBeNull();
  });
});

describe("buildStaticForeignObjectSvg (non-zero selection crop)", () => {
  it("keeps the full document coordinate space while covering the cropped viewBox", () => {
    const svg = buildStaticForeignObjectSvg({
      documentWidth: 1280,
      documentHeight: 900,
      cropRect: { x: 24, y: 163, width: 1232, height: 505.25 },
      scale: 1,
      safeTitle: "Complex artboard",
      serializedHtml: '<html xmlns="http://www.w3.org/1999/xhtml"></html>',
    });
    expect(svg).toContain('width="1232" height="505.25"');
    expect(svg).toContain('viewBox="24 163 1232 505.25"');
    expect(svg).toContain(
      '<foreignObject x="0" y="0" width="1280" height="900">',
    );
  });

  it("expands the foreignObject when a fractional crop extends past stale document metrics", () => {
    const svg = buildStaticForeignObjectSvg({
      documentWidth: 100,
      documentHeight: 100,
      cropRect: { x: 80, y: 70, width: 40, height: 50 },
      scale: 2,
      safeTitle: "Overflow",
      serializedHtml: "<html></html>",
    });
    expect(svg).toContain('width="80" height="100"');
    expect(svg).toContain(
      '<foreignObject x="0" y="0" width="120" height="120">',
    );
  });
});

describe("resolveRasterExportScale (high-fidelity bounded raster export)", () => {
  it("defaults a 1280x900 design to a crisp 2x artifact on a 1x display", () => {
    expect(
      resolveRasterExportScale({
        width: 1280,
        height: 900,
        devicePixelRatio: 1,
      }),
    ).toBe(2);
  });

  it("honors explicit scale presets through 4x", () => {
    expect(
      resolveRasterExportScale({
        width: 1280,
        height: 900,
        requestedScale: 4,
      }),
    ).toBe(4);
  });

  it("keeps both rounded dimensions within the renderer's pixel budget", () => {
    const width = 5000;
    const height = 4999;
    const scale = resolveRasterExportScale({
      width,
      height,
      requestedScale: 2,
    });
    const pixelsWide = Math.ceil(width * scale);
    const pixelsHigh = Math.ceil(height * scale);
    expect(pixelsWide * pixelsHigh).toBeLessThanOrEqual(64 * 1024 * 1024);
    expect([pixelsWide, pixelsHigh]).toEqual([8193, 8191]);
  });

  it("bounds extreme artboards by both canvas side and pixel-area limits", () => {
    const scale = resolveRasterExportScale({
      width: 40_000,
      height: 20_000,
      requestedScale: 4,
    });
    expect(40_000 * scale).toBeLessThanOrEqual(16_384);
    expect(40_000 * 20_000 * scale * scale).toBeLessThanOrEqual(
      64 * 1024 * 1024,
    );
  });

  it("does not re-expand million-pixel artboards past the allocation budget", () => {
    const width = 1_000_000;
    const height = 1_000_000;
    const scale = resolveRasterExportScale({
      width,
      height,
      requestedScale: 4,
    });
    expect(width * scale).toBeLessThanOrEqual(16_384);
    expect(width * height * scale * scale).toBeLessThanOrEqual(
      64 * 1024 * 1024,
    );
  });
});

describe("createSinglePageRasterPdf (real non-web artifact export)", () => {
  const onePixelPng =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

  it("produces a valid PDF payload at a fixed 1280x900 artboard size", async () => {
    const pdf = await createSinglePageRasterPdf({
      dataUrl: onePixelPng,
      width: 1280,
      height: 900,
    });
    const signature = new TextDecoder().decode(
      new Uint8Array(await pdf.arrayBuffer()).subarray(0, 5),
    );
    expect(signature).toBe("%PDF-");
    expect(pdf.type).toBe("application/pdf");
    expect(pdf.size).toBeGreaterThan(500);
  });

  it("maps 96dpi US Letter pixel dimensions to an exact 612x792pt page", async () => {
    const letterPdf = await createSinglePageRasterPdf({
      dataUrl: onePixelPng,
      width: 816,
      height: 1056,
    });
    const text = new TextDecoder("latin1").decode(
      new Uint8Array(await letterPdf.arrayBuffer()),
    );
    const match = text.match(
      /\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/,
    );
    expect(match).not.toBeNull();
    const [, , , widthPt, heightPt] = must(match);
    expect(Number(widthPt)).toBeCloseTo(612, 0);
    expect(Number(heightPt)).toBeCloseTo(792, 0);
  });
});

describe("createMultiPageRasterPdf (multi-screen -> multi-page PDF export)", () => {
  const onePixelPng =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

  it("builds one page per screen, each at its own artboard size", async () => {
    const pdf = await createMultiPageRasterPdf([
      { dataUrl: onePixelPng, width: 816, height: 1056 },
      { dataUrl: onePixelPng, width: 1080, height: 1080 },
      { dataUrl: onePixelPng, width: 300, height: 250 },
    ]);
    const signature = new TextDecoder().decode(
      new Uint8Array(await pdf.arrayBuffer()).subarray(0, 5),
    );
    expect(signature).toBe("%PDF-");
    expect(pdf.type).toBe("application/pdf");
  });

  it("throws instead of producing an empty document", async () => {
    await expect(createMultiPageRasterPdf([])).rejects.toThrow();
  });
});

describe("PDF_MIN_PRINT_RASTER_SCALE (print sharpness floor)", () => {
  it("is at least 2x so a fixed-physical-size PDF page isn't a blurry 96dpi raster", () => {
    expect(PDF_MIN_PRINT_RASTER_SCALE).toBeGreaterThanOrEqual(2);
  });
});

describe("unionExportCropRects (multi-selection image export)", () => {
  it("returns the visual bounds spanning every selected layer", () => {
    expect(
      unionExportCropRects([
        { x: 40, y: 20, width: 80, height: 50 },
        { x: 10, y: 90, width: 30, height: 20 },
        { x: 100, y: 60, width: 70, height: 80 },
      ]),
    ).toEqual({ x: 10, y: 20, width: 160, height: 120 });
  });

  it("ignores empty or non-finite stale measurements", () => {
    expect(
      unionExportCropRects([
        { x: 0, y: 0, width: 0, height: 40 },
        { x: Number.NaN, y: 0, width: 30, height: 40 },
        { x: 12, y: 14, width: 30, height: 40 },
      ]),
    ).toEqual({ x: 12, y: 14, width: 30, height: 40 });
  });
});

describe("getExportCompositeBounds (multi-screen image export)", () => {
  it("preserves the canvas gap between unrotated selected frames", () => {
    expect(
      getExportCompositeBounds([
        { x: 20, y: 10, width: 100, height: 80 },
        { x: 170, y: 40, width: 60, height: 100 },
      ]),
    ).toEqual({ x: 20, y: 10, width: 210, height: 130 });
  });

  it("includes the visual footprint of a rotated frame", () => {
    const bounds = getExportCompositeBounds([
      { x: 10, y: 20, width: 100, height: 40, rotation: 90 },
    ]);
    expect(bounds?.x).toBeCloseTo(40);
    expect(bounds?.y).toBeCloseTo(-10);
    expect(bounds?.width).toBeCloseTo(40);
    expect(bounds?.height).toBeCloseTo(100);
  });
});

describe("EDITOR_CHROME_OVERLAY_SELECTOR (kept out of image exports)", () => {
  it.each([
    "data-agent-native-edit-overlay",
    "data-agent-native-edit-handle",
    "data-agent-native-edge-handle",
    "data-agent-native-rotate-handle",
    "data-agent-native-transform-badge",
    "data-agent-native-spacing-badge",
    "data-agent-native-spacing-overlay",
    "data-agent-native-insertion-guide",
    "data-agent-native-measurement-overlay",
    "data-agent-native-editor-chrome-style",
  ])("targets the %s overlay marker", (marker) => {
    expect(EDITOR_CHROME_OVERLAY_SELECTOR).toContain(`[${marker}]`);
  });

  it.each([
    "data-agent-native-node-id",
    "data-agent-native-layer-name",
    "data-agent-native-text-editing",
    "data-agent-native-runtime-hidden",
  ])("never targets the content marker %s", (marker) => {
    expect(EDITOR_CHROME_OVERLAY_SELECTOR).not.toContain(`[${marker}]`);
  });
});
