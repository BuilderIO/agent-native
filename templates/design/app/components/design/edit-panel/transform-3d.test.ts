import { beforeAll, describe, expect, it, vi } from "vitest";

import {
  readTransform3D,
  removeTransform3D,
  writeTransform3D,
  ZERO_TRANSFORM_3D,
} from "./transform-3d";
import { mergeRotationValue, parseRotationValue } from "./transform-helpers";

beforeAll(() => {
  vi.stubGlobal(
    "DOMMatrixReadOnly",
    class {
      a: number;
      b: number;
      constructor(value: string) {
        const [a = 1, b = 0] = (/\(([^)]*)\)/.exec(value)?.[1] ?? "")
          .split(",")
          .map(Number);
        this.a = a;
        this.b = b;
      }
    },
  );
});

function must(value: string | null): string {
  if (value === null) throw new Error("custom");
  return value;
}

function parts(transform: string | undefined) {
  const reading = readTransform3D(transform);
  if (reading.kind !== "parts") throw new Error("custom");
  return reading.parts;
}

describe("readTransform3D", () => {
  it("reads nothing as an inactive zero state", () => {
    expect(readTransform3D(undefined)).toEqual({
      kind: "parts",
      parts: ZERO_TRANSFORM_3D,
      active: false,
    });
    expect(readTransform3D("none")).toMatchObject({ active: false });
  });

  it("treats a plain 2D rotation as inactive and shares rotateZ", () => {
    expect(readTransform3D("rotate(30deg)")).toMatchObject({
      active: false,
      parts: { rotateZ: 30 },
    });
  });

  it("reads every angle unit as degrees", () => {
    expect(parts("rotateX(0.25turn) rotateY(1.5707963rad)")).toMatchObject({
      rotateX: 90,
      rotateY: 90,
    });
  });

  it("reads negative values and marks the chain active", () => {
    expect(readTransform3D("perspective(800px) rotateY(-20deg)")).toMatchObject(
      { active: true, parts: { rotateY: -20, perspective: 800 } },
    );
  });

  it("reads a skew-free matrix() as 2D parts", () => {
    expect(readTransform3D("matrix(0, 1, -1, 0, 10, 20)")).toMatchObject({
      kind: "parts",
      active: false,
      parts: { rotateZ: 90 },
    });
  });

  it("marks matrix3d, rotate3d and skewed matrices custom", () => {
    expect(
      readTransform3D("matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)"),
    ).toEqual({ kind: "custom", has3d: true });
    expect(readTransform3D("rotate3d(1,1,0,30deg)")).toEqual({
      kind: "custom",
      has3d: true,
    });
    expect(readTransform3D("matrix(1, 0, 1, 1, 0, 0)")).toEqual({
      kind: "custom",
      has3d: false,
    });
    expect(readTransform3D("rotateX(10deg) var(--t)")).toEqual({
      kind: "custom",
      has3d: true,
    });
  });
});

describe("writeTransform3D", () => {
  it("writes the canonical chain in a fixed order", () => {
    expect(
      writeTransform3D(undefined, {
        rotateX: 10,
        rotateY: -20,
        rotateZ: 30,
        perspective: 800,
      }),
    ).toBe("perspective(800px) rotateX(10deg) rotateY(-20deg) rotateZ(30deg)");
  });

  it("returns none when every part is zero", () => {
    expect(writeTransform3D("none", ZERO_TRANSFORM_3D)).toBe("none");
    expect(writeTransform3D("rotateX(0deg)", ZERO_TRANSFORM_3D)).toBe("none");
  });

  it("editing one axis preserves the rest", () => {
    const start =
      "perspective(800px) rotateX(10deg) rotateY(-20deg) rotateZ(30deg)";
    const next = must(
      writeTransform3D(start, { ...parts(start), rotateX: 45 }),
    );
    expect(parts(next)).toEqual({
      rotateX: 45,
      rotateY: -20,
      rotateZ: 30,
      perspective: 800,
    });
  });

  it("keeps translate offsets ahead of the chain and other functions behind", () => {
    const next = must(
      writeTransform3D("translateX(10px) translateY(-5px) scale(1.2)", {
        rotateX: 15,
        rotateY: 0,
        rotateZ: 0,
        perspective: 0,
      }),
    );
    expect(next).toBe(
      "translateX(10px) translateY(-5px) rotateX(15deg) scale(1.2)",
    );
  });

  it("round trips through the Layout rotation field without double counting", () => {
    const written = must(
      writeTransform3D("translateX(4px)", {
        rotateX: 20,
        rotateY: 0,
        rotateZ: 0,
        perspective: 600,
      }),
    );
    const rotated = mergeRotationValue(written, 45);
    expect(parseRotationValue(rotated)).toBe(45);
    expect(parts(rotated)).toEqual({
      rotateX: 20,
      rotateY: 0,
      rotateZ: 45,
      perspective: 600,
    });
    expect(rotated.match(/rotate\(|rotateZ\(/g)).toHaveLength(1);
    expect(rotated.startsWith("translateX(4px)")).toBe(true);
  });

  it("converts a matrix() base into translate/rotate before adding 3D", () => {
    const next = must(
      writeTransform3D("matrix(0, 1, -1, 0, 10, 20)", {
        ...ZERO_TRANSFORM_3D,
        rotateZ: 90,
        rotateX: 30,
      }),
    );
    expect(next).toBe("translate(10px, 20px) rotateX(30deg) rotateZ(90deg)");
  });

  it("refuses to rewrite a custom transform", () => {
    expect(
      writeTransform3D("rotate3d(1,1,0,30deg)", ZERO_TRANSFORM_3D),
    ).toBeNull();
    expect(
      removeTransform3D("matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)"),
    ).toBeNull();
  });
});

describe("removeTransform3D", () => {
  it("restores the 2D transform that existed before the effect", () => {
    const before = "translateX(10px) rotate(30deg)";
    const added = must(
      writeTransform3D(before, {
        ...parts(before),
        rotateX: 40,
        perspective: 500,
      }),
    );
    expect(removeTransform3D(added)).toBe(before);
  });

  it("returns none when nothing else is left", () => {
    expect(removeTransform3D("perspective(500px) rotateY(10deg)")).toBe("none");
  });
});
