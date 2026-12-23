// The names of everything that may leave the runner, and the checks that a file must pass first.
import { closeSync, constants, fstatSync, openSync, readFileSync } from "node:fs";

export const size = { width: 1440, height: 900 };
const both = (name) => [`${name}-editor.png`, `${name}-agents.png`];
/** Eight pictures with the look's setting on, and one of VS Code without the mod. */
export const published = {
  contrast: ["dark", "light", "switched", "back"].flatMap(both),
  plain: ["plain-agents.png"],
};

/** Reads one regular file of our own. A link, a second name or another owner is refused. */
export function readOwn(path, limit) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.nlink !== 1 || stat.uid !== process.getuid() || stat.size > limit) throw Error("file");
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
}
/** A complete PNG of the whole window, at the screen's normal or double resolution. */
export function wholePicture(data) {
  const width = data.length > 45 ? data.readUInt32BE(16) : 0;
  return (
    data.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
    data.subarray(12, 16).toString() === "IHDR" &&
    data.subarray(-8, -4).toString() === "IEND" &&
    [1, 2].some((scale) => width === size.width * scale && data.readUInt32BE(20) === size.height * scale)
  );
}
