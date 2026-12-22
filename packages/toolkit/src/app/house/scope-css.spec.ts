import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import postcss from "postcss";
import { describe, expect, it } from "vitest";

import { scopeHouseKitStyles } from "./scope-css";

const here = path.dirname(fileURLToPath(import.meta.url));

describe("scopeHouseKitStyles", () => {
  it("leaves unrelated CSS files unchanged", async () => {
    const css = ":root { --bg: white; } .btn { color: black; }";
    const result = await postcss([scopeHouseKitStyles("decks-2")]).process(
      css,
      { from: "/app/app/global.css" },
    );
    expect(result.css).toBe(css);
  });

  it("also scopes direct imports of the toolkit house stylesheet", async () => {
    const css =
      '[data-an-house-app] [data-an-part="shell.canvas"] { color: var(--fg-default); }';
    const result = await postcss([
      scopeHouseKitStyles("decks-2", "custom-entry.css"),
    ]).process(css, {
      from: "/repo/packages/toolkit/dist/app/house/styles.css",
    });
    expect(result.css).toBe(
      '[data-an-house-app="decks-2"] [data-an-part="shell.canvas"] { color: var(--fg-default); }',
    );
  });

  it("scopes tokens, appearances, and parts to the target app while keeping @scope agent-native blocks intact", async () => {
    const css = [
      ":root { --gray-1: var(--gray-2); }",
      ".dark { --gray-1: var(--gray-3); }",
      ".light:not([data-palette], [data-palette] *) { --brand-9: var(--brand-10); }",
      "[data-an-house-app] [data-an-part='shell.canvas'] { border-radius: var(--radius-4); }",
      '@scope ([data-app-theme="agent-native"]) { :where(:scope)[data-app-theme="agent-native"] { --surface-app: var(--gray-1); } }',
    ].join("\n");
    const result = await postcss([scopeHouseKitStyles("decks-2")]).process(
      css,
      { from: "/app/app/house/house-v2.css" },
    );
    expect(result.css).toContain(':where([data-an-house-app="decks-2"])');
    expect(result.css).toContain(
      ':is(.dark [data-an-house-app="decks-2"], .dark[data-an-house-app="decks-2"])',
    );
    expect(result.css).toContain(
      "[data-an-house-app=\"decks-2\"] [data-an-part='shell.canvas']",
    );
    expect(result.css).toContain(":where(:scope)[data-app-theme=");
  });

  it("preserves per-app theme selectors and nested scope rules", async () => {
    const css = [
      '@scope ([data-app-theme="brain"]) { .dark { --surface-canvas: var(--gray-1); } }',
      '[data-app-theme="brain"] { color: var(--fg-default); }',
    ].join("\n");
    const result = await postcss([scopeHouseKitStyles("brain-2")]).process(
      css,
      {
        from: "/app/app/house/house-v2.css",
      },
    );
    expect(result.css).toBe(css);
  });

  it("scopes real design-system tokens, agent-native theme, and house-kit styles without leaking :root", async () => {
    const tokens = readFileSync(
      path.resolve(here, "../../../../design-system/css/tokens.css"),
      "utf8",
    );
    const theme = readFileSync(
      path.resolve(
        here,
        "../../../../design-system/css/themes/agent-native.css",
      ),
      "utf8",
    );
    const styles = readFileSync(path.resolve(here, "./styles.css"), "utf8");
    const result = await postcss([scopeHouseKitStyles("tasks-2")]).process(
      `${tokens}\n${theme}\n${styles}`,
      { from: "/app/app/house/house-v2.css" },
    );
    expect(result.css).not.toMatch(/:root\b/);
    expect(result.css).toContain('[data-an-house-app="tasks-2"]');
    expect(result.css).toContain('[data-an-part="shell.sidebar-item"]');
  });

  it("scopes real design-system part styles cleanly without invalid :is(::pseudo) selectors", async () => {
    const tokens = readFileSync(
      path.resolve(here, "../../../../design-system/css/tokens.css"),
      "utf8",
    );
    const theme = readFileSync(
      path.resolve(
        here,
        "../../../../design-system/css/themes/agent-native.css",
      ),
      "utf8",
    );
    const buttonPart = readFileSync(
      path.resolve(here, "../../../../design-system/css/parts/button.css"),
      "utf8",
    );
    const segmentedPart = readFileSync(
      path.resolve(
        here,
        "../../../../design-system/css/parts/segmented-control.css",
      ),
      "utf8",
    );
    const styles = readFileSync(path.resolve(here, "./styles.css"), "utf8");
    const result = await postcss([scopeHouseKitStyles("calendar-2")]).process(
      `${tokens}\n${theme}\n${buttonPart}\n${segmentedPart}\n${styles}`,
      { from: "/app/app/house/house-v2.css" },
    );
    expect(result.css).not.toMatch(/:root\b/);
    expect(result.css).toContain(
      ':where([data-an-house-app="calendar-2"]) :is(.segmented-control)',
    );
    expect(result.css).toContain(
      ':where([data-an-house-app="calendar-2"]) .segmented-control-item::after',
    );
    expect(result.css).not.toMatch(/:is\([^)]*::(?:before|after)\)/);
    const declIdx = result.css.indexOf(
      "@layer theme, base, components, utilities;",
    );
    const compIdx = result.css.indexOf("@layer components");
    expect(declIdx).toBeGreaterThanOrEqual(0);
    expect(compIdx).toBeGreaterThan(declIdx);
  });

  it("contains zero raw color literals or reserved design-system part class selectors in styles.css", () => {
    const css = readFileSync(path.resolve(here, "./styles.css"), "utf8");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(?:rgba?|hsla?)\(\s*(?!var\()/i);
    expect(css).not.toMatch(
      /^\s*\.(?:button|input|card|dialog|menu|select|badge|table|tabs)\b/m,
    );
  });
});
