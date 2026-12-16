export type RgbImage = {
  width: number;
  height: number;
  pixels: Uint8Array;
};

export type SobelEdgeComparison = {
  changedPixels: number;
  comparedPixels: number;
  changedPercent: number;
  targetMet: boolean;
  changedMask: Uint8Array;
  excludedMask: Uint8Array;
  deltas: Uint8Array;
};

function toGrayscale(image: RgbImage) {
  const grayscale = new Float32Array(image.width * image.height);
  for (let pixel = 0; pixel < grayscale.length; pixel += 1) {
    const offset = pixel * 3;
    grayscale[pixel] =
      image.pixels[offset]! * 0.2126 +
      image.pixels[offset + 1]! * 0.7152 +
      image.pixels[offset + 2]! * 0.0722;
  }
  return grayscale;
}

function sobelMagnitudes(image: RgbImage) {
  const magnitudes = new Uint8Array(image.width * image.height);
  const grayscale = toGrayscale(image);
  const at = (x: number, y: number) => grayscale[y * image.width + x]!;

  for (let y = 1; y < image.height - 1; y += 1) {
    for (let x = 1; x < image.width - 1; x += 1) {
      const gradientX =
        -at(x - 1, y - 1) +
        at(x + 1, y - 1) -
        2 * at(x - 1, y) +
        2 * at(x + 1, y) -
        at(x - 1, y + 1) +
        at(x + 1, y + 1);
      const gradientY =
        -at(x - 1, y - 1) -
        2 * at(x, y - 1) -
        at(x + 1, y - 1) +
        at(x - 1, y + 1) +
        2 * at(x, y + 1) +
        at(x + 1, y + 1);
      magnitudes[y * image.width + x] = Math.min(
        255,
        Math.round(Math.hypot(gradientX, gradientY) / 4),
      );
    }
  }

  return magnitudes;
}

export function compareSobelEdges(
  reference: RgbImage,
  capture: RgbImage,
  excludedPixels: Uint8Array,
  threshold: number,
  targetPercent: number,
): SobelEdgeComparison {
  if (
    reference.width !== capture.width ||
    reference.height !== capture.height
  ) {
    throw new Error("Sobel edge images must have matching dimensions");
  }

  const pixelCount = reference.width * reference.height;
  if (
    reference.pixels.length !== pixelCount * 3 ||
    capture.pixels.length !== pixelCount * 3 ||
    excludedPixels.length !== pixelCount ||
    !Number.isFinite(threshold) ||
    threshold < 0 ||
    !Number.isFinite(targetPercent) ||
    targetPercent <= 0
  ) {
    throw new Error("Sobel edge comparison inputs are invalid");
  }

  const referenceEdges = sobelMagnitudes(reference);
  const captureEdges = sobelMagnitudes(capture);
  const edgeExcludedMask = new Uint8Array(pixelCount);
  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    if (excludedPixels[pixel] !== 1) continue;
    const x = pixel % reference.width;
    const y = Math.floor(pixel / reference.width);
    for (let dy = -1; dy <= 1; dy += 1) {
      const neighborY = y + dy;
      if (neighborY < 0 || neighborY >= reference.height) continue;
      for (let dx = -1; dx <= 1; dx += 1) {
        const neighborX = x + dx;
        if (neighborX < 0 || neighborX >= reference.width) continue;
        edgeExcludedMask[neighborY * reference.width + neighborX] = 1;
      }
    }
  }

  const changedMask = new Uint8Array(pixelCount);
  const deltas = new Uint8Array(pixelCount);
  let changedPixels = 0;
  let comparedPixels = 0;
  for (let y = 1; y < reference.height - 1; y += 1) {
    for (let x = 1; x < reference.width - 1; x += 1) {
      const pixel = y * reference.width + x;
      if (edgeExcludedMask[pixel]) continue;
      comparedPixels += 1;
      const delta = Math.abs(referenceEdges[pixel]! - captureEdges[pixel]!);
      deltas[pixel] = delta;
      if (
        referenceEdges[pixel]! > threshold !==
        captureEdges[pixel]! > threshold
      ) {
        changedMask[pixel] = 1;
        changedPixels += 1;
      }
    }
  }

  if (comparedPixels === 0) {
    throw new Error("Sobel edge exclusions cover the full comparison image");
  }

  const changedPercent = (changedPixels / comparedPixels) * 100;
  return {
    changedPixels,
    comparedPixels,
    changedPercent: Number(changedPercent.toFixed(6)),
    targetMet: changedPercent < targetPercent,
    changedMask,
    excludedMask: edgeExcludedMask,
    deltas,
  };
}
