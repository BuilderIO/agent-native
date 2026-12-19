import { chmodSync, lstatSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";

import { atomic, check, read, stateHome, withLease } from "./runtime.ts";

export const suggestionId = "ghostty-natural-language-terminal";
export const suggestionCommand = "an-mod add " + suggestionId + " --shell zsh";

function configFile() {
  const xdg = process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
  check(isAbsolute(xdg), "Expected an absolute XDG_CONFIG_HOME");
  const folders = [join(xdg, "ghostty")];
  if (process.platform === "darwin")
    folders.push(
      join(homedir(), "Library/Application Support/com.mitchellh.ghostty"),
    );
  const files = folders.flatMap((dir) =>
    ["config.ghostty", "config"].map((name) => join(dir, name)),
  );
  const existing = files.filter((file) =>
    lstatSync(file, { throwIfNoEntry: false }),
  );
  check(
    existing.length <= 1,
    "Multiple Ghostty configs found. Keep one active config before installing.",
  );
  return existing[0] ?? join(xdg, "ghostty/config.ghostty");
}

function snapshot(path: string) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  check(
    !stat || (stat.isFile() && stat.nlink === 1),
    "Won't replace a linked file: " + path,
  );
  return {
    path,
    mode: stat && stat.mode & 0o777,
    text: stat ? read(path) : "",
  };
}

function write(file: ReturnType<typeof snapshot>, next: string) {
  const current = snapshot(file.path);
  check(
    current.text === file.text && current.mode === file.mode,
    "File changed: " + file.path,
    3,
  );
  atomic(file.path, next);
  if (file.mode !== undefined) chmodSync(file.path, file.mode);
}

export function ghostty(action: string, plan: boolean) {
  check(
    process.platform !== "win32",
    "This shortcut requires Ghostty with local zsh.",
  );
  const dir = process.env.ZDOTDIR || homedir();
  check(isAbsolute(dir), "Expected an absolute ZDOTDIR");
  const target = join(stateHome(), "ghostty");
  const assets = join(import.meta.dirname, "../assets/ghostty");
  const marker = "# an-mod " + suggestionId;
  const key = read(join(assets, "config.ghostty")).trim();
  const hook =
    '[[ -r "$HOME/.agent-native/mods/ghostty/suggest.zsh" ]] && source "$HOME/.agent-native/mods/ghostty/suggest.zsh"';
  function inspect() {
    const changes = [];
    for (const [path, line] of [
      [configFile(), key],
      [join(dir, ".zshrc"), hook],
    ] as const) {
      const file = snapshot(path);
      const block = "\n" + marker + "\n" + line + "\n";
      const clean = file.text.replace(block, "");
      check(
        !clean.includes(marker),
        "The mod's settings were edited. Check " + path,
      );
      if (line === key && action === "add")
        check(
          !/^\s*keybind\s*=\s*(?:[^=\n]*:)?(?:cmd|super|command)\+i\s*=/im.test(
            clean,
          ),
          "⌘I already has a binding in " +
            path +
            ". Remove it before installing.",
        );
      changes.push({
        file,
        installed: clean !== file.text,
        next: action === "remove" ? clean : clean + block,
      });
    }
    for (const name of ["suggest.zsh", "suggest.ts"]) {
      const file = snapshot(join(target, name));
      const asset = read(join(assets, name));
      check(
        file.mode === undefined || file.text === asset,
        "Local mod files differ. Check " + file.path,
      );
      changes.unshift({
        file,
        installed: file.mode !== undefined,
        next: action === "remove" ? "" : asset,
      });
    }
    return changes;
  }
  function apply() {
    const changes = inspect();
    const paths = changes.map(({ file }) => file.path);
    const installed = changes.every((c) => c.installed);
    const details = {
      target: "ghostty",
      shell: "zsh",
      files: paths,
      installed,
    };
    if (action === "status" || plan) return { ...details, plan };
    const undo: Array<() => void> = [];
    try {
      for (const { file, next } of changes) {
        if (next === file.text) continue;
        write(file, next);
        undo.push(() => {
          const saved = snapshot(file.path);
          if (saved.text !== next) return;
          if (file.mode === undefined) rmSync(file.path);
          else write(saved, file.text);
        });
      }
    } catch (error) {
      for (const restore of undo.reverse()) restore();
      throw error;
    }
    if (action === "remove") {
      for (const { file } of changes) {
        if (file.path.startsWith(target + "/") && !snapshot(file.path).text)
          rmSync(file.path, { force: true });
      }
    }
    return {
      ...details,
      installed: action === "add",
      message:
        action === "add"
          ? "Reload Ghostty settings and open a new zsh tab. Press ⌘I to ask Codex or Claude Code, then Tab to edit the suggestion."
          : "Reload Ghostty settings and open a new tab to finish removing the shortcut.",
    };
  }
  return plan || action === "status" ? apply() : withLease(target, apply);
}
