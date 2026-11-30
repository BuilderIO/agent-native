import { existsSync, readFileSync } from "node:fs";
import { SourceMap } from "node:module";
import { basename, join } from "node:path";

import type { Protocol } from "playwright-core/types/protocol";

type Capture = {
  name: string;
  observedWorstFrameMs: number;
  profile: Protocol.Profiler.Profile;
};

const [, , profileFile, mapsDirectory] = process.argv;
const captures = JSON.parse(readFileSync(profileFile, "utf8")) as Capture[];
const maps = new Map<string, SourceMap | null>();
function label(frame: Protocol.Runtime.CallFrame) {
  const filename = basename(frame.url);
  if (/^[-a-zA-Z0-9_.]+\.js$/.test(filename)) {
    if (!maps.has(filename)) {
      const mapFile = join(mapsDirectory, filename + ".map");
      maps.set(
        filename,
        existsSync(mapFile)
          ? new SourceMap(JSON.parse(readFileSync(mapFile, "utf8")))
          : null,
      );
    }
    const entry = maps
      .get(filename)
      ?.findEntry(frame.lineNumber, frame.columnNumber);
    if (entry && "originalSource" in entry) {
      return `${entry.originalSource}:${entry.originalLine + 1} ${entry.name ?? frame.functionName}`;
    }
  }
  return frame.functionName || "(unmapped script)";
}

const ranked = (times: Map<string, number>, limit: number) =>
  Array.from(times)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([site, micros]) => ({ site, cpuMs: micros / 1000 }));

const results = captures.map(({ name, observedWorstFrameMs, profile }) => {
  if (
    !profile.samples?.length ||
    profile.samples.length !== profile.timeDeltas?.length
  ) {
    throw new Error("CPU profile samples or sampling intervals are missing");
  }
  const labels = new Map(
    profile.nodes.map((node) => [node.id, label(node.callFrame)]),
  );
  const parents = new Map<number, number>();
  for (const node of profile.nodes) {
    for (const child of node.children ?? []) parents.set(child, node.id);
  }
  const self = new Map<string, number>();
  const stacks = new Map<string, number>();
  let nonIdleMicros = 0;
  for (const [index, id] of profile.samples.entries()) {
    const site = labels.get(id);
    if (!site || site === "(idle)") continue;
    const micros = profile.timeDeltas[index]!;
    nonIdleMicros += micros;
    self.set(site, (self.get(site) ?? 0) + micros);
    const chain: string[] = [];
    for (
      let at: number | undefined = id;
      at !== undefined && chain.length < 10;
      at = parents.get(at)
    ) {
      chain.push(labels.get(at) ?? "(unmapped)");
    }
    const stack = chain.join(" <- ");
    stacks.set(stack, (stacks.get(stack) ?? 0) + micros);
  }
  return {
    name,
    observedWorstFrameMs,
    nonIdleMs: nonIdleMicros / 1000,
    self: ranked(self, 20),
    stacks: ranked(stacks, 20),
  };
});

console.log(
  JSON.stringify({ maps: [...maps.values()].filter(Boolean).length, results }),
);
