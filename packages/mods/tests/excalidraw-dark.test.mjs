import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

// Runs the color rule that Fixed Dark Mode ships in its patch, without fetching Excalidraw.
test("Fixed Dark Mode reads every color form the picker takes", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "excalidraw-dark-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const file = readFileSync(
    "../../mods/excalidraw/excalidraw-dark/changes.patch",
    "utf8",
  )
    .split(/^diff --git /m)
    .find((part) => part.startsWith("a/packages/excalidraw/darkModeColor.ts "));
  assert.ok(file, "Missing darkModeColor.ts");
  const source = file
    .split("\n")
    .filter((line) => line.startsWith("+") && !line.startsWith("+++"))
    .map((line) => line.slice(1))
    .join("\n")
    .replace('"./constants"', '"./constants.ts"');
  writeFileSync(join(cwd, "package.json"), '{"type":"module"}');
  writeFileSync(
    join(cwd, "constants.ts"),
    'export const THEME = { LIGHT: "light", DARK: "dark" };\n',
  );
  writeFileSync(join(cwd, "darkModeColor.ts"), source);
  const { fromDisplayedColor, toDisplayedColor } = await import(
    pathToFileURL(join(cwd, "darkModeColor.ts")).href
  );

  // Stands in for the browser, which reads color names through a canvas.
  const names = { red: "#ff0000", transparent: "rgba(0, 0, 0, 0)" };
  const previous = globalThis.document;
  t.after(() => (globalThis.document = previous));
  globalThis.document = {
    createElement: () => ({
      getContext: () => {
        let style = "#000000";
        return {
          set fillStyle(value) {
            style = names[value] ?? style;
          },
          get fillStyle() {
            return style;
          },
        };
      },
    }),
  };

  // Pure red is stored as a light red, which the dark canvas turns back.
  for (const red of ["#f00", "#F00", "red", "#ff0000"])
    assert.equal(fromDisplayedColor(red, "dark"), "#ff9292", red);
  assert.equal(fromDisplayedColor("#f008", "dark"), "#ff929288");
  assert.equal(fromDisplayedColor("#ff000088", "dark"), "#ff929288");
  assert.equal(toDisplayedColor("#fff", "dark"), "#000000");
  assert.equal(toDisplayedColor("#ff9292", "dark"), "#ac3f3f");
  assert.equal(fromDisplayedColor("transparent", "dark"), "transparent");
  for (const color of ["#f00", "red", "#f008", "transparent"]) {
    assert.equal(fromDisplayedColor(color, "light"), color);
    assert.equal(toDisplayedColor(color, "light"), color);
  }
});
