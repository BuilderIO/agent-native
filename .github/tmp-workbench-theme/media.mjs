// The names of everything that may leave the runner, and the checks that a file must pass first.
import { closeSync, constants, fstatSync, openSync, readFileSync } from "node:fs";

export const size = { width: 1440, height: 900 };
const both = (...names) => names.flatMap((name) => [`${name}-editor.png`, `${name}-agents.png`]);
/** The pictures of each part. They leave only when the whole part passed. */
export const published = {
  looks: [...both("still", "compare-hc-dark", "compare-hc-light", "compare-light", "mac-light", "mac-dark"), "settings.png"],
  chat: [...both("dark", "light", "again", "hc-dark", "hc-light", "off")],
  plain: [...both("plain-hc-dark", "plain-hc-light", "plain-light")],
  "plain-chat": [],
  old: [...both("old-dark", "old-light"), "old-repo-agents.png"],
  unit: [],
  windows: [
    ...both("start-light", "paper", "draft-light", "draft-dark"),
    "start-over-rest.png",
    "start-over-hover.png",
    "start-over-confirm.png",
    "inline-edit.png",
    "files-changed.png",
  ],
  "levels-before": [],
  levels: [
    ...["codex-default", "codex-auto-review", "codex-full-access", "codex-sent"],
    ...["claude-default", "claude-accept-edits", "claude-plan", "claude-auto", "claude-bypass"],
    ...["local-default", "local-allow-all", "local-autopilot"],
    ...["agents-claude-bypass", "agents-codex-full-access", "agents-codex-sent"],
  ].map((name) => `level-${name}.png`),
  themes: [...both("quiet", "solarized"), "repo-agents.png"],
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
