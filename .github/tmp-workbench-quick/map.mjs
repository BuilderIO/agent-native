// Reads [[file, line, column]] of compiled files, prints the matching source positions.
import { readFileSync } from "node:fs";
import { SourceMap } from "node:module";
import { join, normalize } from "node:path";

const maps = new Map();
function map(file) {
  if (!maps.has(file)) {
    const encoded = readFileSync(file, "utf8").match(
      /\/\/# sourceMappingURL=data:application\/json[^,]*;base64,([A-Za-z0-9+/=]+)\s*$/,
    );
    maps.set(file, encoded && new SourceMap(JSON.parse(Buffer.from(encoded[1], "base64").toString("utf8"))));
  }
  return maps.get(file);
}
const frames = JSON.parse(readFileSync(0, "utf8"));
console.log(
  JSON.stringify(
    frames.map(([file, line, column]) => {
      const entry = map(file)?.findEntry(line - 1, column - 1);
      return entry?.originalLine === undefined
        ? null
        : [normalize(join(file.replace(/^out\//, "src/"), "..", entry.originalSource.split("/").pop())), entry.originalLine + 1];
    }),
  ),
);
