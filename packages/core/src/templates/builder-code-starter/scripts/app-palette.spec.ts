import { describe, expect, it } from "vitest";

import { readShadcnValues, renderPaletteCss } from "./app-palette";

const SLOTS = ["background", "primary", "primary-foreground", "radius"];

function fakeDesignSystem() {
  const calls: Array<{ brand: string; background?: object }> = [];
  return {
    calls,
    ds: {
      SHADCN_SLOTS: SLOTS,
      createPalette(input: { brand: string; background?: object }) {
        calls.push(input);
        const tokens = () => ({
          srgb: { "--brand-9": input.brand, "--brand-contrast": "#fff" },
          p3: { "--brand-9": "oklch(0 0 0)", "--brand-contrast": "white" },
        });
        return { input, light: tokens(), dark: tokens() };
      },
      paletteCss: (palette: unknown) => JSON.stringify(palette),
    },
  };
}

const css = `@import "tailwindcss";

:root {
  --background: 0 0% 100%;
  --primary: 39 100% 64%;
  --primary-foreground: 212 54% 11%;
  --muted-foreground: 0 0% 43%;
  --radius: 0;
}

.dark {
  --background: 212 54% 11%;
}
`;

describe("app palette", () => {
  it("reads :root and lets .dark override it", () => {
    const { light, dark } = readShadcnValues(css);
    expect(light.background).toBe("0 0% 100%");
    expect(dark.background).toBe("212 54% 11%");
    expect(dark.primary).toBe("39 100% 64%");
  });

  it("bridges only the names global.css sets", () => {
    const out = renderPaletteCss(fakeDesignSystem().ds, css);
    expect(out).toContain("--theme-primary: var(--primary);");
    expect(out).not.toContain("--theme-card");
  });

  it("keeps the palette's fill and label colors on every appearance", () => {
    const out = renderPaletteCss(fakeDesignSystem().ds, css);
    expect(out).toContain('"--brand-9":"hsl(var(--primary))"');
    expect(out).toContain(
      '"--brand-contrast":"hsl(var(--primary-foreground))"',
    );
    expect(out).not.toContain("oklch(0 0 0)");
  });

  it("generates a dark-ground palette as a dark scale", () => {
    const { ds, calls } = fakeDesignSystem();
    renderPaletteCss(ds, css);
    expect(calls[1]?.background).toEqual({
      light: "#ffffff",
      dark: "#0d1b2b",
    });
  });

  it("maps the radius onto the toolkit's radius scale", () => {
    const factor = (radius: string) =>
      /--radius-factor: ([\d.]+);/.exec(
        renderPaletteCss(
          fakeDesignSystem().ds,
          css.replace("--radius: 0;", `--radius: ${radius};`),
        ),
      )?.[1];
    expect(factor("0")).toBe("0");
    expect(factor("0.5rem")).toBe("1");
    expect(factor("14px")).toBe("2");
  });

  it("names the slot when a color isn't HSL channels", () => {
    expect(() =>
      renderPaletteCss(
        fakeDesignSystem().ds,
        css.replace("39 100% 64%", "#ffc147"),
      ),
    ).toThrow(/--primary/);
  });
});
