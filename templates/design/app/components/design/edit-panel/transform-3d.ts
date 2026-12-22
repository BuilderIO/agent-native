import {
  isTransform3DActive,
  parseTransform3DParts,
  type Transform3DParts,
} from "@shared/canvas-math";

import { mergeRotationValue, parseRotationValue } from "./transform-helpers";

export const ZERO_TRANSFORM_3D: Transform3DParts = {
  rotateX: 0,
  rotateY: 0,
  rotateZ: 0,
  perspective: 0,
};

export type Transform3DReading =
  | { kind: "parts"; parts: Transform3DParts; active: boolean }
  | { kind: "custom"; has3d: boolean };

const THREE_D_ONLY = /matrix3d\(|rotate3d\(|perspective\(|rotate[XY]\(/i;
const TRANSLATE_FN = /^translate(?:X|Y)?$/i;
const STRIPPED_FN = /^(?:perspective|rotate|rotateX|rotateY|rotateZ)$/i;

function round(value: number, step = 10) {
  const rounded = Math.round(value * step) / step;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function splitFunctions(transform: string): string[] | null {
  const tokens: string[] = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i < transform.length; i += 1) {
    const char = transform.charAt(i);
    if (depth === 0) {
      if (/\s/.test(char)) continue;
      if (start === -1) start = i;
    }
    if (char === "(") depth += 1;
    if (char === ")") {
      depth -= 1;
      if (depth < 0) return null;
      if (depth === 0) {
        tokens.push(transform.slice(start, i + 1));
        start = -1;
      }
    }
  }
  return depth === 0 && start === -1 ? tokens : null;
}

function functionName(token: string) {
  return token.slice(0, token.indexOf("(")).trim();
}

function normalizeMatrix(transform: string): string | null {
  if (!/^\s*matrix\(/i.test(transform)) return transform;
  const next = mergeRotationValue(transform, parseRotationValue(transform));
  return /matrix\(/i.test(next) ? null : next;
}

export function readTransform3D(
  transform: string | undefined,
): Transform3DReading {
  const value = transform?.trim();
  if (!value || value === "none") {
    return { kind: "parts", parts: { ...ZERO_TRANSFORM_3D }, active: false };
  }
  const has3d = THREE_D_ONLY.test(value);
  const normalized = /var\(/i.test(value) ? null : normalizeMatrix(value);
  const parts = normalized ? parseTransform3DParts(normalized) : null;
  if (!normalized || !parts || !splitFunctions(normalized)) {
    return { kind: "custom", has3d };
  }
  return {
    kind: "parts",
    parts: {
      rotateX: round(parts.rotateX),
      rotateY: round(parts.rotateY),
      rotateZ: round(parts.rotateZ),
      perspective: round(parts.perspective),
    },
    active: isTransform3DActive(parts),
  };
}

export function writeTransform3D(
  transform: string | undefined,
  parts: Transform3DParts,
): string | null {
  const value = transform?.trim();
  let base = "";
  if (value && value !== "none") {
    if (readTransform3D(value).kind === "custom") return null;
    base = normalizeMatrix(value) ?? "";
  }
  const functions = splitFunctions(base) ?? [];
  const translates = functions.filter((fn) =>
    TRANSLATE_FN.test(functionName(fn)),
  );
  const rest = functions.filter((fn) => {
    const name = functionName(fn);
    return !TRANSLATE_FN.test(name) && !STRIPPED_FN.test(name);
  });
  const rotateX = round(parts.rotateX);
  const rotateY = round(parts.rotateY);
  const rotateZ = round(parts.rotateZ);
  const perspective = parts.perspective > 0 ? round(parts.perspective) : 0;
  const chain: string[] = [];
  if (perspective > 0) chain.push(`perspective(${perspective}px)`);
  if (rotateX !== 0) chain.push(`rotateX(${rotateX}deg)`);
  if (rotateY !== 0) chain.push(`rotateY(${rotateY}deg)`);
  if (perspective > 0 || rotateX !== 0 || rotateY !== 0) {
    if (rotateZ !== 0) chain.push(`rotateZ(${rotateZ}deg)`);
  } else if (rotateZ !== 0) {
    chain.push(`rotate(${rotateZ}deg)`);
  }
  const next = [...translates, ...chain, ...rest].join(" ");
  return next || "none";
}

export function removeTransform3D(
  transform: string | undefined,
): string | null {
  const reading = readTransform3D(transform);
  if (reading.kind === "custom") return null;
  return writeTransform3D(transform, {
    ...reading.parts,
    rotateX: 0,
    rotateY: 0,
    perspective: 0,
  });
}
