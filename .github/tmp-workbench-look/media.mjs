// The names of everything that may leave the runner, and the checks that a file must pass first.
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readFileSync,
} from "node:fs";

export const size = { width: 1440, height: 900 };
/** Other window sizes for the title bar. A picture's name ends with the width. 1024 showed the title under Sign In. */
export const widths = {
  1280: { width: 1280, height: 800 },
  1024: { width: 1024, height: 684 },
  640: { width: 640, height: 684 },
};
export const views = ["editor", "menu", "readme", "agents"];
/** Pictures and clips of the real window, in this order. `windows` is how many My Code windows are open then. */
export const captures = [
  { name: "editor", kind: "still", windows: 1 },
  { name: "look-1", kind: "clip", windows: 1 },
  { name: "look-2", kind: "clip", windows: 1 },
  { name: "editor-after", kind: "still", windows: 1 },
  { name: "agents", kind: "still", windows: 2 },
];
export const fileOf = ({ name, kind }) =>
  name + (kind === "clip" ? ".mp4" : ".png");
const pictures = (name, list) => list.map((view) => `${name}-${view}.png`);
/** Pictures of the title bar case. At 640 it only measures, because the side bar may not fit there. */
export const titles = [
  "first",
  "first-1280",
  "first-1024",
  "long-1024",
  "again-1024",
  "reopened",
  "reopened-1024",
];
export const published = {
  store: captures.map((c) => "window/" + fileOf(c)),
  look: [
    ...pictures("on", [...views, "run"]),
    ...pictures("switched", [...views, "untouched", "chosen-on", "chosen-off"]),
    ...pictures("again", ["first", "third", "closed", "off"]),
    ...pictures("review", ["bar", "bar-1024", "answer"]),
    ...["on", "off"].flatMap((look) =>
      ["codex", "local"].flatMap((agent) =>
        pictures(`chips-${look}-${agent}`, ["file", "selection", "clicked"]),
      ),
    ),
    ...pictures("off", views),
    ...pictures("title", titles),
  ],
  plain: pictures("plain", views),
};

export const absent = (path) => {
  try {
    lstatSync(path);
    return false;
  } catch (error) {
    return error.code === "ENOENT";
  }
};
/** Reads one regular file of our own. A link, a second name or another owner is refused. */
export function readOwn(path, limit) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stat = fstatSync(fd);
    if (
      !stat.isFile() ||
      stat.nlink !== 1 ||
      stat.uid !== process.getuid() ||
      stat.size > limit
    )
      throw Error("file");
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
}
/** A complete PNG of the whole window, at the screen's normal or double resolution. */
export function wholePicture(data, name = "") {
  const expected = widths[/-(\d+)\.png$/.exec(name)?.[1]] ?? size;
  const width = data.length > 45 ? data.readUInt32BE(16) : 0;
  return (
    data.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
    data.subarray(12, 16).toString() === "IHDR" &&
    data.subarray(-8, -4).toString() === "IEND" &&
    [1, 2].some(
      (scale) =>
        width === expected.width * scale &&
        data.readUInt32BE(20) === expected.height * scale,
    )
  );
}
