// The made-up project shown in every picture. Nothing in it comes from a person or another repository.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const json = (value) => JSON.stringify(value, null, 2) + "\n";
const files = {
  ".gitignore": "node_modules/\ndist/\n",
  "README.md": `# Tide Clock

A quiet clock for your desk that shows when the next high tide reaches your harbor.

## What it shows

- The water level right now, drawn as a slow wave
- The time left until the next high or low tide
- The moon, because it does most of the work

## Harbors

| Harbor | Delay | Usual range |
| --- | --- | --- |
| North Pier | none | 3.1 m |
| Shell Bay | 18 min | 2.4 m |
| Heron Point | 42 min | 3.8 m |

Pick a harbor once. The clock remembers it.
`,
  "package.json": json({
    name: "tide-clock",
    version: "1.2.0",
    private: true,
    type: "module",
    scripts: { build: "tsc", test: "node --test dist/test" },
  }),
  "tsconfig.json": json({
    compilerOptions: {
      target: "ES2022",
      module: "NodeNext",
      moduleResolution: "NodeNext",
      lib: ["ES2022", "DOM"],
      types: [],
      strict: true,
      outDir: "dist",
    },
    include: ["src", "test"],
  }),
  "index.html": `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Tide Clock</title>
    <link rel="stylesheet" href="styles/clock.css" />
  </head>
  <body>
    <canvas id="clock" width="480" height="480"></canvas>
    <script type="module" src="dist/src/clock.js"></script>
  </body>
</html>
`,
  "styles/clock.css": `body {
  display: grid;
  place-items: center;
  min-height: 100vh;
  margin: 0;
  background: #0f1d24;
}

#clock {
  border-radius: 50%;
  box-shadow: 0 24px 80px rgb(0 0 0 / 40%);
}
`,
  "src/harbors.ts": `export interface Harbor {
  readonly name: string;
  /** Minutes after the reference harbor. */
  readonly delay: number;
  /** Meters between low and high water. */
  readonly range: number;
}

export const harbors: readonly Harbor[] = [
  { name: "North Pier", delay: 0, range: 3.1 },
  { name: "Shell Bay", delay: 18, range: 2.4 },
  { name: "Heron Point", delay: 42, range: 3.8 },
];
`,
  "src/moon.ts": `const LUNAR_MONTH = 29.530588 * 24 * 60 * 60_000;
const NEW_MOON = Date.UTC(2026, 0, 18, 19, 52);

/** Returns the moon's age from 0 (new) through 0.5 (full) to 1. */
export function moonPhase(time: number): number {
  const age = (time - NEW_MOON) / LUNAR_MONTH;
  return age - Math.floor(age);
}
`,
  "src/tide.ts": `import { harbors, type Harbor } from "./harbors.js";
import { moonPhase } from "./moon.js";

/** Time between two high tides, in milliseconds. */
const CYCLE = (12 * 60 + 25) * 60_000;

export interface Tide {
  readonly harbor: string;
  readonly height: number;
  readonly rising: boolean;
  readonly nextHigh: Date;
}

/** Spring tides follow a new or full moon, neap tides come in between. */
function moonPull(time: number): number {
  return 1 + 0.2 * Math.cos(moonPhase(time) * 4 * Math.PI);
}

function heightAt(time: number, harbor: Harbor): number {
  const shifted = time - harbor.delay * 60_000;
  const wave = Math.cos((shifted / CYCLE) * 2 * Math.PI);
  return (harbor.range / 2) * wave * moonPull(time);
}

function nextHighTide(time: number, harbor: Harbor): Date {
  const offset = harbor.delay * 60_000;
  return new Date(Math.ceil((time - offset) / CYCLE) * CYCLE + offset);
}

export function readTide(time: number, harbor = harbors[0]): Tide {
  const height = heightAt(time, harbor);

  return {
    harbor: harbor.name,
    height,
    rising: heightAt(time + 60_000, harbor) > height,
    nextHigh: nextHighTide(time, harbor),
  };
}
`,
  "src/clock.ts": `import { readTide } from "./tide.js";

const canvas = document.querySelector<HTMLCanvasElement>("#clock")!;
const context = canvas.getContext("2d")!;

function draw(now: number): void {
  const { width, height } = canvas;
  const tide = readTide(now);
  const level = height * (0.5 - tide.height / 8);

  context.clearRect(0, 0, width, height);
  context.fillStyle = tide.rising ? "#3d8fb0" : "#2f6f8f";
  context.fillRect(0, level, width, height - level);

  const minutes = Math.round((tide.nextHigh.getTime() - now) / 60_000);
  context.fillText(\`\${tide.harbor}, high tide in \${minutes} min\`, 120, 240);
}

setInterval(() => draw(Date.now()), 1000);
`,
  "test/tide.test.ts": `import { readTide } from "../src/tide.js";

const now = Date.UTC(2026, 5, 1);
const { nextHigh } = readTide(now);

console.assert(nextHigh.getTime() >= now, "the next high tide is ahead");
console.assert(!readTide(nextHigh.getTime()).rising, "it falls after that");
`,
};

/** The made-up answer of the review case: each change with its place, as VS Code's text edits want it. */
export function reviewChanges(folder) {
  const changes = {
    "src/tide.ts": [
      ["  readonly nextHigh: Date;\n", "  readonly nextLow: Date;\n"],
      [
        "    nextHigh: nextHighTide(time, harbor),\n",
        "    nextLow: new Date(nextHighTide(time + CYCLE / 2, harbor).getTime() - CYCLE / 2),\n",
      ],
    ],
    "src/clock.ts": [
      [
        "  context.fillText(`${tide.harbor}, high tide in ${minutes} min`, 120, 240);\n",
        "  context.fillText(`Low tide at ${tide.nextLow.toLocaleTimeString()}`, 120, 270);\n",
      ],
    ],
  };
  return Object.entries(changes).map(([name, added]) => ({
    path: join(folder, name),
    edits: added.map(([after, text]) => {
      const [before, rest, ...more] = files[name].split(after);
      if (rest === undefined || more.length) throw Error("place");
      const line = (before + after).split("\n").length;
      const range = { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1 };
      return { range, text };
    }),
  }));
}

/** Without Git, a chat in the Agents window works in the folder itself. */
export function makeProject(folder, git = true) {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), text, { flag: "wx" });
  }
  if (!git) return;
  const env = {
    PATH: "/usr/bin:/bin",
    HOME: dirname(folder),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
  };
  for (const args of [
    ["init", "-q", "-b", "main"],
    ["add", "."],
    [
      "-c",
      "user.name=Demo",
      "-c",
      "user.email=demo@example.invalid",
      "commit",
      "-qm",
      "Start tide clock",
    ],
  ])
    execFileSync("/usr/bin/git", args, { cwd: folder, env, stdio: "ignore" });
}
