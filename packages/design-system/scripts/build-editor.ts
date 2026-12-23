import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { tokensCss } from "../src/css.js";
import { baselineTheme } from "../src/themes/baseline.js";
import type { TokenMap } from "../src/tokens/primitives.js";
import { STANDARD_ROLES } from "../src/tokens/roles.js";

const source = resolve(import.meta.dirname, "../css");
const output = resolve(import.meta.dirname, "../dist/editor");
function write(file: string, css: string) {
  const target = resolve(output, file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, css);
}

function scoped(css: string) {
  return `@scope ([data-design-system]:not([data-design-system] *)) to ([data-design-content]) {\n${css}\n}\n`;
}

function declarations(tokens: TokenMap) {
  return Object.entries(tokens)
    .map(([key, value]) => `  ${key}: ${value};`)
    .join("\n");
}

const base = scoped(`
${tokensCss(undefined, "scope")}
:where(:scope) {
${declarations(baselineTheme.tokens)}
  font-family: var(--font-family-sans);
  font-size: var(--font-size-1);
  line-height: var(--line-height-1);
  isolation: isolate;
  --_inline-direction: 1;
  --_inline-start-align: left;
}
:scope:dir(rtl) {
  --_inline-direction: -1;
  --_inline-start-align: right;
}
:where(:scope, .light, .dark, [data-palette]) {
${declarations(STANDARD_ROLES)}
  color: var(--fg-default);
}
@layer components {
  :where(*), :where(*)::before, :where(*)::after { box-sizing: border-box; }
  :where(button, input, select, textarea) { font: inherit; color: inherit; margin: 0; }
}
`);
write("base.css", base + sheet("direction.css") + sheet("text-styles.css"));

function sheet(file: string) {
  const css = readFileSync(resolve(source, file), "utf8");
  const names = [...css.matchAll(/@keyframes ([\w-]+)/g)].map(
    (match) => match[1],
  );
  return scoped(
    names.reduce(
      (text, name) => text.replaceAll(name, `an-editor-${name}`),
      css,
    ),
  );
}

const styles = readFileSync(resolve(source, "styles.css"), "utf8");
const full = styles.replaceAll(/@import "\.\/(.+?)";/g, (_, file: string) => {
  const css = sheet(file);
  write(file, css);
  return css;
});
write("../editor.css", base + full);
for (const entry of readdirSync(resolve(source, "components"))) {
  write(
    `components/${entry}`,
    readFileSync(resolve(source, "components", entry), "utf8"),
  );
}
