declare module "d3-cam02" {
  interface ColorAppearance {
    J: number;
    C: number;
    h: number;
    toString(): string;
  }
  export function jch(color: string): ColorAppearance;
  export function jch(
    lightness: number,
    chroma: number,
    hue: number,
  ): ColorAppearance;
}
