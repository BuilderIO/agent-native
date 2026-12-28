/**
 * Live voice snippets through Handy 0.10.3's transcription hook. Handy writes the
 * dictated text to the hook's stdin and pastes its stdout. History keeps the
 * original. Handy pastes the original if the hook exits non-zero, pastes nothing
 * if it succeeds with no output, and drops one trailing newline.
 */
import { createHash, randomUUID } from "node:crypto";
import {
  chmod,
  link,
  lstat,
  mkdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";

import {
  MAX_SNIPPET_LENGTH,
  triggerKey,
  type Snippet,
} from "./handyTranscript.ts";

export const MAX_LIVE_SNIPPETS = 100;
const HOOK = "transcription";
const CONFIG = "agent-native-snippets.json";

/**
 * Constant JavaScript for Automation. Snippets are read as data, never written
 * into the script, and a byte comparison tells our hook from anyone else's.
 */
export const HANDY_HOOK_SCRIPT = `#!/usr/bin/osascript -l JavaScript
// Agent-Native voice snippets for Handy. Turning the mod off removes this file.
function key(phrase) {
  return phrase.trim().replace(/[.!?]$/, "").trim().replace(/\\s+/g, " ").toLowerCase();
}

// Only a whole dictation is replaced, and only with a single line, so this hook
// never adds a line break that an app could treat as Return.
function expand(text, config) {
  const said = key(text);
  const hits = config.snippets.filter((s) => key(s.phrase) === said);
  if (!said || hits.length !== 1) return text;
  const value = hits[0].value;
  return typeof value === "string" && value.trim() && !/[\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029]/.test(value)
    ? value
    : text;
}

function run() {
  ObjC.import("Foundation");
  ObjC.import("stdlib");
  try {
    const input = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile;
    const text = $.NSString.alloc.initWithDataEncoding(input, $.NSUTF8StringEncoding).js;
    const path = $.NSHomeDirectory().js + "/Library/Application Support/com.pais.handy/hooks/agent-native-snippets.json";
    const config = $.NSString.stringWithContentsOfFileEncodingError(path, $.NSUTF8StringEncoding, null).js;
    // Handy removes one trailing newline, so give it one to remove.
    const output = expand(text, JSON.parse(config)) + "\\n";
    $.NSFileHandle.fileHandleWithStandardOutput.writeData($(output).dataUsingEncoding($.NSUTF8StringEncoding));
  } catch (error) {
    // Say nothing: Handy logs stderr, and an error can quote dictated text.
    $.exit(1);
  }
}
`;

export type SnippetProblem =
  | "none"
  | "too-many"
  | "phrase"
  | "duplicate"
  | "value"
  | "multiline";

/** Why these snippets cannot run during dictation, or null if they all can. */
export function liveSnippetProblem(
  snippets: readonly Snippet[],
): SnippetProblem | null {
  if (snippets.length === 0) return "none";
  if (snippets.length > MAX_LIVE_SNIPPETS) return "too-many";
  const keys = new Set<string>();
  for (const { phrase, value } of snippets) {
    const key = triggerKey(phrase);
    if (!key || phrase.length > MAX_SNIPPET_LENGTH) return "phrase";
    if (keys.has(key)) return "duplicate";
    keys.add(key);
    if (!value.trim() || value.length > MAX_SNIPPET_LENGTH) return "value";
    if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(value)) return "multiline";
  }
  return null;
}

/** "broken" means our hook is in place but dictation is pasted unchanged. */
export type LiveSnippetState = "off" | "on" | "broken" | "other-hook";

function digest(snippets: unknown): string {
  return createHash("sha256").update(JSON.stringify(snippets)).digest("hex");
}

/** The exact bytes we write, so that any hand edit to the saved file shows. */
function configText(snippets: unknown): string {
  return JSON.stringify({ version: 1, snippets, digest: digest(snippets) });
}

function missing(error: unknown): null {
  if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
  throw error;
}

async function configState(path: string): Promise<"none" | "ours" | "edited"> {
  const stats = await lstat(path).catch(missing);
  if (!stats) return "none";
  if (!stats.isFile()) return "edited";
  const text = await readFile(path, "utf8");
  try {
    const saved: unknown = JSON.parse(text);
    if (!saved || typeof saved !== "object" || !("snippets" in saved))
      return "edited";
    return text === configText(saved.snippets) ? "ours" : "edited";
  } catch (error) {
    if (error instanceof SyntaxError) return "edited";
    throw error;
  }
}

/** Whose hook this is, told by its bytes alone. */
async function hookState(hook: string): Promise<"off" | "on" | "other-hook"> {
  try {
    if (!(await lstat(hook)).isFile()) return "other-hook";
    return (await readFile(hook, "utf8")) === HANDY_HOOK_SCRIPT
      ? "on"
      : "other-hook";
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "off";
    throw error;
  }
}

export async function liveSnippetState(
  dataDir: string,
): Promise<LiveSnippetState> {
  const hooks = join(dataDir, "hooks");
  const state = await hookState(join(hooks, HOOK));
  if (state !== "on") return state;
  return (await canRun(join(hooks, HOOK), join(hooks, CONFIG)))
    ? "on"
    : "broken";
}

/** Handy must be able to execute the hook, and the hook must be able to read snippets. */
async function canRun(hook: string, config: string): Promise<boolean> {
  try {
    if (!((await lstat(hook)).mode & 0o100)) return false;
    if (!(await lstat(config)).isFile()) return false;
    const saved: unknown = JSON.parse(await readFile(config, "utf8"));
    // A hand edit that still works stays on.
    return (
      !!saved &&
      typeof saved === "object" &&
      "snippets" in saved &&
      Array.isArray(saved.snippets) &&
      saved.snippets.every(
        (s: unknown) =>
          !!s &&
          typeof s === "object" &&
          "phrase" in s &&
          typeof s.phrase === "string" &&
          "value" in s &&
          typeof s.value === "string",
      ) &&
      liveSnippetProblem(saved.snippets) === null
    );
  } catch (error) {
    if (error instanceof SyntaxError) return false;
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "EACCES" || code === "EPERM")
      return false;
    throw error;
  }
}

/** Turn live snippets on or update them. A hook we did not write is left alone. */
export async function enableLiveSnippets(
  dataDir: string,
  snippets: readonly Snippet[],
): Promise<"on" | "other-hook" | "edited-snippets" | SnippetProblem> {
  const problem = liveSnippetProblem(snippets);
  if (problem) return problem;
  if (!(await lstat(dataDir)).isDirectory())
    throw new Error("Handy data folder is missing");
  const hooks = join(dataDir, "hooks");
  const hook = join(hooks, HOOK);
  // Never write through a linked hooks folder: it may be someone's dotfiles.
  const folder = await lstat(hooks).catch(missing);
  if (folder && !folder.isDirectory()) return "other-hook";
  if ((await hookState(hook)) === "other-hook") return "other-hook";
  if ((await configState(join(hooks, CONFIG))) === "edited")
    return "edited-snippets";
  await mkdir(hooks, { recursive: true });

  const temp = join(hooks, `.agent-native-${randomUUID()}`);
  try {
    await writeFile(temp, configText(snippets), {
      mode: 0o600,
      flag: "wx",
    });
    await rename(temp, join(hooks, CONFIG));
    await writeFile(temp, HANDY_HOOK_SCRIPT, { mode: 0o700, flag: "wx" });
    await chmod(temp, 0o700);
    // link() fails when the hook exists, so it can never replace one.
    await link(temp, hook).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "EEXIST") throw error;
    });
    // An existing hook of ours may have lost its executable bit.
    if ((await hookState(hook)) === "on") await chmod(hook, 0o700);
  } finally {
    await rm(temp, { force: true });
  }
  const state = await hookState(hook);
  if (state !== "on") {
    await rm(join(hooks, CONFIG), { force: true });
    return "other-hook";
  }
  return "on";
}

/**
 * Turn live snippets off. Also run this before uninstalling Handy: its data is
 * kept and shared with copies opened from Finder or at login. A saved snippet
 * file that someone edited is kept.
 */
export async function disableLiveSnippets(
  dataDir: string,
): Promise<"off" | "other-hook" | "edited-snippets"> {
  const hooks = join(dataDir, "hooks");
  const hook = join(hooks, HOOK);
  const state = await hookState(hook);
  // An edited copy of our hook may still read the saved snippets, so keep both.
  if (state === "other-hook") return state;
  if (state === "on") await rm(hook);
  const config = join(hooks, CONFIG);
  const saved = await configState(config);
  if (saved === "edited") return "edited-snippets";
  if (saved === "ours") await rm(config);
  return "off";
}
