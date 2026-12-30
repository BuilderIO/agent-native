// @effect-diagnostics nodeBuiltinImport:off -- Electron main installs and removes these helper scripts in a private profile.
// Editors that save MLT XML (Kdenlive, Shotcut) share these two tools. Both work
// on a copy of the saved project; the open window and the original are never
// touched. They run on the Node inside Desktop, so no developer tools are needed.

export const MLT_JS = String.raw`// Read and write saved MLT XML projects. No dependencies, so it runs on the
// Node inside Desktop without developer tools.
import { readFileSync } from "node:fs";

export class Unsupported extends Error {}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (text) =>
  text.replace(/&(#x?[0-9a-fA-F]+|[a-z]+);/g, (whole, name) => {
    if (name[0] !== "#") return ENTITIES[name] ?? whole;
    return String.fromCodePoint(name[1] === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1)));
  });
const encode = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r/g, "&#13;");
const encodeAttr = (text) => encode(text).replace(/"/g, "&quot;").replace(/\n/g, "&#10;").replace(/\t/g, "&#9;");

export class Element {
  constructor(tag, attrs = {}, children = []) {
    this.tag = tag;
    this.attrs = attrs;
    this.children = children;
  }
  get(name) {
    return this.attrs[name];
  }
  set(name, value) {
    this.attrs[name] = value;
  }
  get elements() {
    return this.children.filter((child) => child instanceof Element);
  }
  get text() {
    return this.children.filter((child) => typeof child === "string").join("");
  }
  set text(value) {
    this.children = [value];
  }
  all(tag) {
    return this.elements.filter((child) => child.tag === tag);
  }
  *walk() {
    yield this;
    for (const child of this.elements) yield* child.walk();
  }
  clone() {
    return new Element(this.tag, { ...this.attrs }, this.children.map((c) => (typeof c === "string" ? c : c.clone())));
  }
  toString() {
    const attrs = Object.entries(this.attrs).map(([k, v]) => " " + k + '="' + encodeAttr(v) + '"').join("");
    if (!this.children.length) return "<" + this.tag + attrs + "/>";
    const body = this.children.map((c) => (typeof c === "string" ? encode(c) : c.toString())).join("");
    return "<" + this.tag + attrs + ">" + body + "</" + this.tag + ">";
  }
}

const TOKEN = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<\/([^\s>]+)\s*>|<([^\s/>!?]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/y;

export function parseXml(source) {
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const top = new Element("#top");
  const stack = [top];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    const match = TOKEN.exec(text);
    if (!match) throw new Unsupported("This project file is damaged or not XML.");
    const [, cdata, closing, tag, rawAttrs, empty, plain] = match;
    const parent = stack[stack.length - 1];
    if (cdata !== undefined) parent.children.push(cdata);
    else if (plain !== undefined) parent.children.push(decode(plain));
    else if (closing !== undefined) {
      if (stack.length === 1 || parent.tag !== closing) throw new Unsupported("This project file is damaged or not XML.");
      stack.pop();
    } else if (tag !== undefined) {
      const attrs = {};
      for (const [, name, a, b] of rawAttrs.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[name] = decode(a ?? b);
      const element = new Element(tag, attrs);
      parent.children.push(element);
      if (!empty) stack.push(element);
    }
  }
  if (stack.length !== 1 || top.elements.length !== 1) throw new Unsupported("This project file is damaged or not XML.");
  return top.elements[0];
}

// The chat agent hands over paths and options in a file, so none of the user's
// text is ever typed into a shell command.
export function requestArgs(argv, keys) {
  if (argv[0] !== "--request") return argv;
  if (argv.length !== 2) throw new Unsupported("Use --request with one file.");
  const request = JSON.parse(readFileSync(argv[1], "utf8"));
  const args = [];
  for (const [key, value] of Object.entries(request)) {
    const kind = keys[key];
    const text = (item) => typeof item === "string" && item.length > 0;
    if (key === "project" && text(value) && value.startsWith("/")) continue;
    if (kind === "number" && Number.isFinite(value)) args.push("--" + flag(key) + "=" + value);
    else if (kind === "boolean" && typeof value === "boolean") {
      if (value) args.push("--" + flag(key));
    } else if (kind === "tracks" && Array.isArray(value) && value.every((v) => text(v) && /^[AV][1-9][0-9]?$/.test(v)))
      args.push(...value.map((v) => "--voice-track=" + v));
    else if (kind === "clips" && value && typeof value === "object" && Object.entries(value).every(([clip, at]) => /^[1-9][0-9]*$/.test(clip) && Number.isFinite(at)))
      args.push(...Object.entries(value).map(([clip, at]) => "--clip-focus=" + clip + "=" + at));
    else throw new Unsupported("request.json has a setting this tool cannot use: " + key.slice(0, 40));
  }
  if (typeof request.project !== "string" || !request.project.startsWith("/"))
    throw new Unsupported("request.json needs the project's full path.");
  return [...args, "--", request.project];
}
const flag = (key) => key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());

export const toXml = (root) => "<?xml version='1.0' encoding='utf-8'?>\n" + root.toString() + "\n";

export const propElement = (element, name) => element.all("property").find((p) => p.get("name") === name);
export const prop = (element, name) => propElement(element, name)?.text;
export function setProp(element, name, value) {
  const found = propElement(element, name);
  if (found) found.text = value;
}

export class Clock {
  constructor(profile) {
    this.num = Number(profile.get("frame_rate_num"));
    this.den = Number(profile.get("frame_rate_den"));
    this.fps = this.num / this.den;
  }
  frames(value) {
    if (value === undefined) return undefined;
    if (!value.includes(":")) return Number(value);
    const [hours, minutes, seconds] = value.split(":");
    return Math.round((Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds.replace(",", "."))) * this.fps);
  }
  text(frames) {
    let millis = Math.round((frames * this.den * 1000) / this.num);
    const pad = (n, size = 2) => String(n).padStart(size, "0");
    const hours = Math.floor(millis / 3600000);
    millis %= 3600000;
    const minutes = Math.floor(millis / 60000);
    millis %= 60000;
    return pad(hours) + ":" + pad(minutes) + ":" + pad(Math.floor(millis / 1000)) + "." + pad(millis % 1000, 3);
  }
}

export function merge(ranges) {
  const merged = [];
  for (const [start, end] of [...ranges].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    if (end <= start) continue;
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

// Parts of [start, end) not covered by the sorted, merged ranges.
export function subtract(start, end, ranges) {
  const kept = [];
  for (const [low, high] of ranges) {
    if (high <= start || low >= end) continue;
    if (low > start) kept.push([start, low]);
    start = Math.max(start, high);
  }
  if (start < end) kept.push([start, end]);
  return kept;
}

export const shifted = (position, cuts) =>
  position - cuts.reduce((sum, [low, high]) => sum + Math.max(0, Math.min(position, high) - low), 0);
`;

const CUT_PAUSES = String.raw`// Cut silent pauses from a saved project into a new copy. The original is only
// read. Every track is cut at the same frames, so picture and sound stay in sync.
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, mkdtempSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { Unsupported, merge, requestArgs, subtract, toXml } from "./mlt.mjs";
import { Project, app } from "__PROJECT__";

// The tool inside the Store's own copy of the app, two folders above this script's folder.
function bundled(name) {
  let root = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 3; i++) root = dirname(root);
  const path = join(root, app.bundle, "Contents", "MacOS", name);
  if (!existsSync(path)) throw new Unsupported("This " + app.name + " is missing its " + name + " tool. Reinstall it from the Store.");
  return path;
}

// The project file is untrusted: its XML can name filters that write files or
// load addresses. These tools get no network and may only write in work.
function run(command, args, work) {
  const name = basename(command);
  const env = { PATH: "/usr/bin:/bin", LANG: "en_US.UTF-8", HOME: work, TMPDIR: work + "/", XDG_CONFIG_HOME: work, XDG_CACHE_HOME: work, XDG_DATA_HOME: work };
  if (process.platform === "darwin") {
    const rules = "(version 1)(allow default)(deny network*)(deny appleevent-send)(deny lsopen)(deny user-preference*)(deny file-write*)" +
      "(allow file-write* (subpath " + JSON.stringify(work) + ") (literal \"/dev/null\"))";
    args = ["-p", rules, command, ...args];
    command = "/usr/bin/sandbox-exec";
  }
  const result = spawnSync(command, args, { env, cwd: work, encoding: "utf8", stdio: ["ignore", "ignore", "pipe"], maxBuffer: 1 << 28, timeout: 3600000 });
  if (result.error) throw new Unsupported("Could not run " + name + ": " + result.error.message);
  if (result.status !== 0) throw new Unsupported(name + " failed: " + result.stderr.slice(-400));
  return result.stderr;
}

// Silent ranges, in frames, of the timeline's own mixed sound.
function detect(project, voice, folder, options) {
  const probe = project.probe(voice, folder);
  const work = realpathSync(mkdtempSync(join(tmpdir(), app.extension + "-pauses-")));
  let log;
  try {
    const source = join(work, "probe." + app.extension);
    const sound = join(work, "mix.wav");
    writeFileSync(source, toXml(probe));
    run(options.melt, [source, "-consumer", "avformat:" + sound, "vn=1", "ar=48000", "real_time=-1"], work);
    if (!existsSync(sound) || statSync(sound).size < 1024) throw new Unsupported(app.name + "'s renderer produced no sound to measure.");
    log = run(options.ffmpeg, ["-hide_banner", "-nostdin", "-i", sound, "-af", "silencedetect=noise=" + options.threshold + "dB:d=" + options.minPause, "-f", "null", "-"], work);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  const starts = [...log.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...log.matchAll(/silence_end: (-?[\d.]+)/g)].map((m) => Number(m[1]));
  const { fps } = project.clock;
  const total = project.duration();
  return merge(starts.map((start, i) => {
    const end = ends[i] ?? total / fps;
    const low = start <= 0.05 ? 0 : Math.ceil((start + options.padding) * fps);
    const high = end >= total / fps - 0.05 ? total : Math.floor((end - options.padding) * fps);
    return [Math.max(low, 0), Math.min(high, total)];
  }));
}

function main(input) {
  const argv = requestArgs(input, { minPause: "number", threshold: "number", padding: "number", dryRun: "boolean", voiceTracks: "tracks" });
  // "--threshold -30" would otherwise read -30 as another option.
  const joined = [];
  for (let i = 0; i < argv.length; i++)
    if (argv[i] === "--") { joined.push(...argv.slice(i)); break; }
    else joined.push(argv[i] === "--threshold" ? "--threshold=" + argv[++i] : argv[i]);
  const { values, positionals } = parseArgs({
    args: joined,
    allowPositionals: true,
    options: {
      output: { type: "string" },
      threshold: { type: "string", default: "-35" },
      "min-pause": { type: "string", default: "0.7" },
      padding: { type: "string", default: "0.15" },
      "voice-track": { type: "string", multiple: true, default: [] },
      melt: { type: "string" },
      ffmpeg: { type: "string" },
      "dry-run": { type: "boolean", default: false },
    },
  });
  const options = {
    threshold: Number(values.threshold),
    minPause: Number(values["min-pause"]),
    padding: Number(values.padding),
    melt: values.melt ? resolve(values.melt) : bundled("melt"),
    ffmpeg: values.ffmpeg ? resolve(values.ffmpeg) : bundled("ffmpeg"),
  };
  if (!values["voice-track"].every((name) => /^[av][1-9][0-9]?$/i.test(name))) throw new Unsupported("Name voice tracks as A1, A2 and so on.");
  if (positionals.length !== 1) throw new Unsupported("Name one ." + app.extension + " project.");
  if (![options.threshold, options.minPause, options.padding].every(Number.isFinite) || options.minPause <= 0 || options.padding < 0)
    throw new Unsupported("Those pause settings are not numbers this tool can use.");
  const source = resolve(positionals[0]);
  const extension = extname(source);
  const output = resolve(values.output ?? source.slice(0, source.length - extension.length) + " - tightened" + extension);
  const project = new Project(source);
  if (dirname(output) !== dirname(source)) throw new Unsupported("Keep the copy beside the original so its media links still work.");
  if (!values["dry-run"] && lstatSync(output, { throwIfNoEntry: false })) throw new Unsupported(basename(output) + " already exists. Choose another name.");
  const kept = project.protectedRanges();
  const voice = values["voice-track"].length ? project.voiceTracks(values["voice-track"]) : null;
  const found = detect(project, voice, dirname(source), options);
  const cuts = merge(found.flatMap(([low, high]) => subtract(low, high, kept))).filter(([a, b]) => b - a >= 2);
  const before = project.duration();
  const length = (ranges) => ranges.reduce((sum, [a, b]) => sum + b - a, 0);
  const removed = length(cuts);
  if (removed >= before) throw new Unsupported("The whole timeline is quieter than the threshold. Lower it.");
  const seconds = (frames) => Math.round((frames / project.clock.fps) * 100) / 100;
  const report = {
    cuts: cuts.map(([a, b]) => [project.clock.text(a), project.clock.text(b)]),
    secondsBefore: seconds(before),
    secondsRemoved: seconds(removed),
    secondsKeptForTransitionsOrEffects: seconds(length(found) - removed),
    ...project.openState(source),
    output: null,
  };
  if (cuts.length && !values["dry-run"]) {
    project.apply(cuts);
    project.newIdentity();
    writeFileSync(output, toXml(project.root), { flag: "wx" });
    report.output = output;
  }
  console.log(JSON.stringify(report, null, 2));
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.log(JSON.stringify({ error: error.message }));
  process.exitCode = 2;
}
`;

const VERTICAL_COPY = String.raw`// Make a 9:16 copy of a saved project. Every video clip gets the editor's own
// position effect that fills the tall frame, so each one can still be nudged
// there. The original is only read.
import { lstatSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, resolve } from "node:path";
import { parseArgs } from "node:util";

import { Unsupported, prop, requestArgs, toXml } from "./mlt.mjs";
import { Project, app } from "__PROJECT__";

const WIDTH = 1080;
const HEIGHT = 1920;

function sourceSize(producer) {
  let width = Number(prop(producer, "meta.media.width"));
  let height = Number(prop(producer, "meta.media.height"));
  if (!width || !height) return null;
  const num = Number(prop(producer, "meta.media.sample_aspect_num"));
  const den = Number(prop(producer, "meta.media.sample_aspect_den"));
  if (num && den) width *= num / den;
  const index = prop(producer, "video_index") ?? "0";
  const turned = prop(producer, "meta.attr." + index + ".stream.rotate.markup") ?? prop(producer, "meta.media." + index + ".codec.rotate");
  if (["90", "270", "-90"].includes(turned))
    [width, height] = [height, width];
  return [width, height];
}

// Scale to cover the tall frame; focus 0 keeps the left edge, 1 the right.
function fill([width, height], focus) {
  const scale = Math.max(WIDTH / width, HEIGHT / height);
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  return [Math.round((WIDTH - w) * focus), Math.round((HEIGHT - h) / 2), w, h];
}

function reframe(project, focus, perClip) {
  const framed = [];
  const review = [];
  let number = 0;
  for (const clip of project.videoClips()) {
    number += 1;
    const label = { clip: number, at: project.clock.text(clip.start), name: basename(prop(clip.producer, "resource") || "title") };
    const size = sourceSize(clip.producer);
    if (!size || project.isGenerated(clip.producer)) {
      review.push({ ...label, why: "a title or generated clip keeps its own layout" });
      continue;
    }
    if (project.hasOwnFrame(clip)) {
      review.push({ ...label, why: "already has its own position or crop" });
      continue;
    }
    const [x, y, w, h] = fill(size, perClip.get(number) ?? focus);
    project.addFrame(clip, [x, y, w, h], number);
    framed.push({ ...label, x });
  }
  return [framed, review];
}

function turn(project) {
  const profile = project.root.all("profile")[0];
  if (Number(profile.get("height")) >= Number(profile.get("width"))) throw new Unsupported("This project is already tall or square.");
  const fps = project.clock.fps.toFixed(2).replace(/\.?0+$/, "");
  Object.assign(profile.attrs, {
    width: String(WIDTH), height: String(HEIGHT), display_aspect_num: "9", display_aspect_den: "16",
    sample_aspect_num: "1", sample_aspect_den: "1", description: "Vertical HD " + fps + " fps",
  });
  project.setProfileName(fps);
}

function main(input) {
  const argv = requestArgs(input, { focus: "number", clipFocus: "clips", dryRun: "boolean" });
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      output: { type: "string" },
      focus: { type: "string", default: "0.5" },
      "clip-focus": { type: "string", multiple: true, default: [] },
      "dry-run": { type: "boolean", default: false },
    },
  });
  if (positionals.length !== 1) throw new Unsupported("Name one ." + app.extension + " project.");
  const source = resolve(positionals[0]);
  const extension = extname(source);
  const output = resolve(values.output ?? source.slice(0, source.length - extension.length) + " - vertical" + extension);
  const focus = Number(values.focus);
  const perClip = new Map(values["clip-focus"].map((item) => item.split("=").map(Number)));
  if (![focus, ...perClip.values()].every((v) => v >= 0 && v <= 1)) throw new Unsupported("Focus goes from 0 (left) to 1 (right).");
  const project = new Project(source);
  if (dirname(output) !== dirname(source)) throw new Unsupported("Keep the copy beside the original so its media links still work.");
  if (!values["dry-run"] && lstatSync(output, { throwIfNoEntry: false })) throw new Unsupported(basename(output) + " already exists. Choose another name.");
  if (project.hasSubtitles()) throw new Unsupported("Timelines with subtitles are not supported yet.");
  turn(project);
  const [framed, review] = reframe(project, focus, perClip);
  if (!framed.length && !review.length) throw new Unsupported("There are no video clips on the timeline.");
  const report = { framed, checkByHand: review, ...project.openState(source), output: null };
  if (!values["dry-run"]) {
    project.newIdentity();
    writeFileSync(output, toXml(project.root), { flag: "wx" });
    report.output = output;
  }
  console.log(JSON.stringify(report, null, 2));
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.log(JSON.stringify({ error: error.message }));
  process.exitCode = 2;
}
`;

// Each editor names its own module that reads its projects.
export const cutPausesJs = (projectFile: string) =>
  CUT_PAUSES.replace("__PROJECT__", `./${projectFile}`);
export const verticalCopyJs = (projectFile: string) =>
  VERTICAL_COPY.replace("__PROJECT__", `./${projectFile}`);
