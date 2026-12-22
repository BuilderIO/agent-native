import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { chromium } from "playwright";
import { build } from "vite";

const root = path.resolve(import.meta.dirname, "../../../design-system-react");
const [file, output, kind = "react"] = process.argv.slice(2);
if (!file || !output || !["react", "model"].includes(kind))
  throw Error("Expected App.tsx, evidence directory and react or model");
const code = readFileSync(file, "utf8");
const report = execFileSync(
  process.execPath,
  [path.join(root, "benchmark/check-submission.ts"), kind, path.resolve(file)],
  { encoding: "utf8" },
);
const entry = path.join(root, "trial-entry.tsx");
const app = path.join(root, "trial-app.tsx");
const result = await build({
  root,
  configFile: false,
  envFile: false,
  publicDir: false,
  logLevel: "error",
  plugins: [
    {
      name: "trial",
      resolveId(id, importer) {
        if (id === entry || id === "submission")
          return id === entry ? entry : app;
        if (importer === app) {
          if (id === "@agent-native/design-system/editor.css")
            return "\0provided-css";
          if (
            !/^(?:react(?:\/jsx-runtime)?|@tabler\/icons-react|@agent-native\/design-system-react\/[a-z0-9-]+)$/.test(
              id,
            )
          )
            throw Error("Unsupported import");
        }
        return null;
      },
      load(id) {
        if (id === "\0provided-css") return "";
        if (id === app) return code;
        if (id !== entry) return null;
        return kind === "model"
          ? 'import run from "submission"; globalThis.result=run();'
          : 'import App from "submission";import {createRoot} from "react-dom/client";import {ThemeProvider} from "@agent-native/design-system-react/theme-provider";createRoot(document.getElementById("app")).render(<ThemeProvider density="compact" appearance={window.scheme}><App/></ThemeProvider>);';
      },
    },
  ],
  build: {
    write: false,
    minify: false,
    lib: { entry, formats: ["iife"], name: "Replay" },
  },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});
const bundle = (Array.isArray(result) ? result : [result])
  .flatMap((r) => ("output" in r ? r.output : []))
  .find((chunk) => chunk.type === "chunk" && chunk.isEntry);
if (!bundle || bundle.type !== "chunk")
  throw Error("Missing submission bundle");
const css = readFileSync(
  path.join(root, "../design-system/dist/editor.css"),
  "utf8",
);
mkdirSync(output, { recursive: true });
writeFileSync(path.join(output, "compiler.json"), report);
const browser = await chromium.launch({ chromiumSandbox: true });
try {
  for (const scheme of ["light", "dark"] as const) {
    const page = await browser.newPage({
      colorScheme: scheme,
      serviceWorkers: "block",
      acceptDownloads: false,
      viewport: { width: 960, height: 640 },
    });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) => route.abort());
    await page.setContent(
      `<!doctype html><html lang="en"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'"><title>Trial</title><style>body{margin:0}${css}</style><main id="app"></main></html>`,
    );
    await page.evaluate((value) => {
      Object.assign(window, { scheme: value });
    }, scheme);
    await page.addScriptTag({ content: bundle.code });
    if (kind === "model") {
      const value = await page.evaluate(() => Reflect.get(window, "result"));
      if (value == null || errors.length)
        throw Error(errors.join("\n") || "Missing result");
      writeFileSync(
        path.join(output, "result.json"),
        JSON.stringify(value, null, 2),
      );
      break;
    }
    await page
      .locator("#app > *")
      .first()
      .waitFor({ state: "attached", timeout: 5000 });
    await page.evaluate(() => document.fonts.ready);
    const tree = await page.locator("body").ariaSnapshot();
    await page.screenshot({
      path: path.join(output, scheme + ".png"),
      animations: "disabled",
    });
    if (!tree.trim() || errors.length)
      throw Error(errors.join("\n") || "Empty accessibility tree");
    writeFileSync(path.join(output, scheme + ".txt"), tree);
    await page.close();
  }
} finally {
  await browser.close();
}
