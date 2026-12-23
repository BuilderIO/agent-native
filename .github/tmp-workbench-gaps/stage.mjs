// Copies the named pictures of one phase that fully passed into a new folder. Nothing else is ever uploaded.
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

import { published, readOwn, wholePicture } from "./media.mjs";

export function stage(phase, local, target) {
  if (readOwn(join(local, phase + ".ok"), 100).toString() !== phase)
    throw Error("phase");
  const files = published[phase].map((name) => {
    const data = readOwn(join(local, name), 40 * 1024 ** 2);
    if (name.endsWith(".png") ? !wholePicture(data, name) : !data.length)
      throw Error("picture");
    return [basename(name), data];
  });
  mkdirSync(target); // Fails when it already exists.
  for (const [name, data] of files)
    writeFileSync(join(target, name), data, { flag: "wx" });
  return files.length;
}

if (import.meta.main) {
  try {
    const files = stage(...process.argv.slice(2, 5));
    console.log(JSON.stringify({ code: "STAGED", files }));
  } catch {
    console.log(JSON.stringify({ code: "NOTHING_STAGED" }));
    process.exitCode = 1;
  }
}
