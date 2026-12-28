// @effect-diagnostics nodeBuiltinImport:off -- Electron main installs and removes the Kdenlive helper scripts in a private profile.
// Kdenlive has no plug-in API and no live control on macOS, so both mods work on
// a copy of the saved project. The open window and the original are never touched.
// The scripts run on the Node inside Desktop, so no developer tools are needed.

export const KDENLIVE_PROJECT_JS = String.raw`// Read and write a saved Kdenlive project (MLT XML). No dependencies, so it
// runs on the Node inside Desktop without developer tools.
import { lstatSync, readFileSync } from "node:fs";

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
    } else if (kind === "tracks" && Array.isArray(value) && value.every((v) => text(v) && /^A[1-9][0-9]?$/.test(v)))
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

const animated = (effect) => effect.all("property").some((p) => p.text.includes(";"));
const isFade = (effect) => (prop(effect, "kdenlive_id") ?? "").startsWith("fade");
const GUIDES = "kdenlive:sequenceproperties.guides";
const GROUPS = "kdenlive:sequenceproperties.groups";
const SUBTITLES = "kdenlive:sequenceproperties.subtitlesList";

export class Project {
  constructor(path) {
    if (!/\.kdenlive$/i.test(path) || !lstatSync(path, { throwIfNoEntry: false })?.isFile())
      throw new Unsupported("Name a .kdenlive project file, not a link or a folder.");
    this.root = parseXml(readFileSync(path, "utf8"));
    const profile = this.root.all("profile")[0];
    if (this.root.tag !== "mlt" || !profile) throw new Unsupported("This is not a Kdenlive project.");
    this.clock = new Clock(profile);
    this.byId = new Map(this.root.elements.filter((e) => e.get("id")).map((e) => [e.get("id"), e]));
    const sequences = this.root.all("tractor").filter((e) => prop(e, "kdenlive:uuid"));
    if (sequences.length !== 1) throw new Unsupported("Projects with more than one sequence are not supported yet.");
    this.sequence = sequences[0];
    this.tracks = [];
    for (const reference of this.sequence.all("track")) {
      const track = this.byId.get(reference.get("producer"));
      if (track?.tag !== "tractor") continue; // the black background
      this.tracks.push({ reference, track, playlists: track.all("track").map((t) => this.byId.get(t.get("producer"))) });
    }
    if (!this.tracks.length) throw new Unsupported("The timeline has no tracks.");
  }

  // Each blank and clip in a playlist, with where it starts and how long it is.
  items(playlist) {
    const items = [];
    let position = 0;
    for (const element of playlist.elements) {
      let length;
      if (element.tag === "blank") length = this.clock.frames(element.get("length"));
      else if (element.tag === "entry") length = this.clock.frames(element.get("out")) - this.clock.frames(element.get("in")) + 1;
      else continue;
      items.push({ element, start: position, length });
      position += length;
    }
    return items;
  }

  duration() {
    let total = 0;
    for (const { playlists } of this.tracks)
      for (const playlist of playlists)
        for (const { element, start, length } of this.items(playlist))
          if (element.tag === "entry") total = Math.max(total, start + length);
    return total;
  }

  hasSubtitles() {
    if (![undefined, "", "[]"].includes(prop(this.sequence, SUBTITLES))) return true;
    for (const e of this.root.walk())
      if (e.tag === "filter" && prop(e, "mlt_service") === "avfilter.subtitles" && !prop(e, "internal_added")) return true;
    return false;
  }

  // Frames that must not be removed: transitions and clips with effects.
  protectedRanges() {
    if (this.hasSubtitles()) throw new Unsupported("Timelines with subtitles are not supported yet.");
    const ranges = [];
    for (const container of [this.sequence, ...this.tracks.map((t) => t.track)]) {
      for (const effect of container.all("filter"))
        if (!prop(effect, "internal_added") && animated(effect))
          throw new Unsupported("Keyframed track or master effects are not supported yet.");
      for (const transition of container.all("transition")) {
        if (prop(transition, "internal_added")) continue;
        const low = this.clock.frames(transition.get("in"));
        const high = this.clock.frames(transition.get("out"));
        if (low === undefined || high === undefined) throw new Unsupported("A transition has no fixed range.");
        ranges.push([low, high + 1]);
      }
    }
    for (const { track, playlists } of this.tracks) {
      if (prop(track, "kdenlive:locked_track") === "1") throw new Unsupported("Unlock every track first. A locked track cannot be cut.");
      for (const playlist of playlists)
        for (const { element, start, length } of this.items(playlist)) {
          if (element.tag !== "entry") continue;
          const source = this.byId.get(element.get("producer"));
          if (!source || source.tag === "tractor") throw new Unsupported("Nested sequences are not supported yet.");
          ranges.push(...this.effectRanges(element, start, length));
        }
    }
    return merge(ranges);
  }

  // Fades keep their own frames; steady effects can be split freely.
  effectRanges(entry, start, length) {
    const ranges = [];
    const first = this.clock.frames(entry.get("in"));
    for (const effect of entry.all("filter")) {
      if (prop(effect, "internal_added")) continue;
      const low = effect.get("in");
      const high = effect.get("out");
      if (isFade(effect) && high !== undefined) {
        const from = (this.clock.frames(low) || first) - first;
        const to = this.clock.frames(high) - first + 1;
        ranges.push([start + Math.max(from, 0), start + Math.min(to, length)]);
      } else if (animated(effect) || low !== undefined || high !== undefined) {
        ranges.push([start, start + length]);
      }
    }
    return ranges;
  }

  // Map A1, A2... or a track's own name to track indexes.
  voiceTracks(names) {
    const audio = this.tracks.map((t, i) => [t, i]).filter(([t]) => prop(t.track, "kdenlive:audio_track") === "1").map(([, i]) => i);
    const labels = new Map();
    audio.reverse().forEach((index, number) => {
      labels.set("a" + (number + 1), index);
      const name = prop(this.tracks[index].track, "kdenlive:track_name");
      if (name) labels.set(name.toLowerCase(), index);
    });
    return new Set(names.map((name) => {
      const index = labels.get(name.toLowerCase());
      if (index === undefined) throw new Unsupported("No audio track called " + name + ". Found: " + [...labels.keys()].join(", "));
      return index;
    }));
  }

  apply(cuts) {
    // Where every clip starts before the edit, and where its pieces land.
    const pieces = new Map();
    this.tracks.forEach(({ playlists }, index) => {
      for (const playlist of playlists) {
        const rebuilt = [];
        let gap = 0;
        for (const { element, start, length } of this.items(playlist)) {
          const kept = subtract(start, start + length, cuts);
          if (element.tag === "blank") {
            gap += kept.reduce((sum, [low, high]) => sum + high - low, 0);
            continue;
          }
          if (gap) rebuilt.push(new Element("blank", { length: this.clock.text(gap) }));
          gap = 0;
          const first = this.clock.frames(element.get("in"));
          for (const [low, high] of kept) {
            const part = element.clone();
            part.set("in", this.clock.text(first + low - start));
            part.set("out", this.clock.text(first + high - start - 1));
            this.dropOutsideFades(part);
            rebuilt.push(part);
          }
          pieces.set(index + ":" + start, kept.map(([low]) => shifted(low, cuts)));
        }
        const others = playlist.elements.filter((c) => c.tag !== "entry" && c.tag !== "blank");
        playlist.children = [...others, ...rebuilt];
      }
    });
    for (const container of [this.sequence, ...this.tracks.map((t) => t.track)])
      for (const transition of container.all("transition")) {
        if (prop(transition, "internal_added")) continue;
        for (const end of ["in", "out"])
          transition.set(end, this.clock.text(shifted(this.clock.frames(transition.get(end)), cuts)));
      }
    this.regroup(cuts, pieces);
    this.moveMarkers(cuts);
    this.resize();
  }

  // A fade belongs only to the piece that holds its frames.
  dropOutsideFades(part) {
    const low = this.clock.frames(part.get("in"));
    const high = this.clock.frames(part.get("out"));
    part.children = part.children.filter((child) => {
      if (!(child instanceof Element) || child.tag !== "filter" || !isFade(child) || child.get("out") === undefined) return true;
      const start = this.clock.frames(child.get("in")) || low;
      return !(this.clock.frames(child.get("out")) < low || start > high);
    });
  }

  regroup(cuts, pieces) {
    const text = prop(this.sequence, GROUPS);
    if (!text) return;
    const leaf = (node, track, position) => ({ ...node, data: track + ":" + position + ":" + node.data.split(":")[2] });
    // One node becomes a list: picture and sound pairs stay one pair per piece.
    const rebuild = (node) => {
      if (node.type === "Leaf") {
        const [track, position] = node.data.split(":").map(Number);
        if (node.leaf !== "clip") return [leaf(node, track, shifted(position, cuts))];
        return (pieces.get(track + ":" + position) ?? []).map((p) => leaf(node, track, p));
      }
      const children = (node.children ?? []).map(rebuild);
      if (node.type === "AVSplit" && new Set(children.map((c) => c.length)).size === 1)
        return children[0].map((_, i) => ({ ...node, children: children.map((c) => c[i]) }));
      const flat = children.flat();
      return flat.length > 1 ? [{ ...node, children: flat }] : flat;
    };
    const groups = JSON.parse(text).flatMap(rebuild).filter((g) => g.type !== "Leaf");
    setProp(this.sequence, GROUPS, JSON.stringify(groups, null, 4) + "\n");
  }

  moveMarkers(cuts) {
    const text = prop(this.sequence, GUIDES);
    if (!text?.trim()) return;
    const markers = JSON.parse(text);
    for (const marker of markers) marker.pos = shifted(marker.pos, cuts);
    setProp(this.sequence, GUIDES, JSON.stringify(markers, null, 4) + "\n");
  }

  resize() {
    const total = this.duration();
    const last = this.clock.text(Math.max(total - 1, 0));
    for (const element of [this.sequence, ...this.tracks.map((t) => t.track)])
      if (element.get("out") !== undefined) element.set("out", last);
    for (const tractor of this.root.all("tractor"))
      for (const reference of tractor.all("track"))
        if (reference.get("producer") === this.sequence.get("id")) {
          tractor.set("out", last);
          reference.set("out", last);
        }
    setProp(this.sequence, "kdenlive:duration", this.clock.text(total));
    setProp(this.sequence, "kdenlive:maxduration", String(total));
    for (const name of ["position", "zonein", "zoneout"]) {
      const key = "kdenlive:sequenceproperties." + name;
      const value = prop(this.sequence, key);
      if (value && /^\d+$/.test(value)) setProp(this.sequence, key, String(Math.min(Number(value), total)));
    }
  }

  // Give the copy its own id so it never shares backups with the original.
  newIdentity() {
    // The copy gets its own cache folder, not the original's.
    const shared = (child) => child instanceof Element && child.tag === "property" && child.get("name") === "kdenlive:docproperties.storagefolder";
    for (const element of this.root.walk()) element.children = element.children.filter((child) => !shared(child));
    for (const element of this.root.walk())
      if (element.tag === "property" && element.get("name") === "kdenlive:docproperties.documentid")
        element.text = String(Date.now());
  }
}
`;

export const KDENLIVE_CUT_PAUSES_JS = String.raw`// Cut silent pauses from a saved Kdenlive project into a new copy.
// The original is only read. Every track is cut at the same frames, so linked
// picture and sound stay in sync.
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, mkdtempSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { Project, Unsupported, merge, requestArgs, subtract, toXml } from "./kdenlive_project.mjs";

// The tool inside the Store's own Kdenlive, two folders above this script's folder.
function bundled(name) {
  let root = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 3; i++) root = dirname(root);
  const path = join(root, "kdenlive.app", "Contents", "MacOS", name);
  if (!existsSync(path)) throw new Unsupported("This Kdenlive is missing its " + name + " tool. Reinstall it from the Store.");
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
  const probe = project.root.clone();
  // Kdenlive stores media paths relative to the project's own folder.
  // Never the root written in the file, which could point anywhere.
  probe.set("root", folder);
  if (voice) {
    const keep = new Set([...voice].map((i) => project.tracks[i].reference.get("producer")));
    const audible = new Set(project.tracks.map((t) => t.reference.get("producer")));
    for (const tractor of probe.all("tractor"))
      if (audible.has(tractor.get("id")) && !keep.has(tractor.get("id")))
        for (const reference of tractor.all("track")) reference.set("hide", "both");
  }
  const work = realpathSync(mkdtempSync(join(tmpdir(), "kdenlive-pauses-")));
  let log;
  try {
    const source = join(work, "probe.kdenlive");
    const sound = join(work, "mix.wav");
    writeFileSync(source, toXml(probe));
    run(options.melt, [source, "-consumer", "avformat:" + sound, "vn=1", "ar=48000", "real_time=-1"], work);
    if (!existsSync(sound) || statSync(sound).size < 1024) throw new Unsupported("Kdenlive's renderer produced no sound to measure.");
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
  if (!values["voice-track"].every((name) => /^a[1-9][0-9]?$/i.test(name))) throw new Unsupported("Name voice tracks as A1, A2 and so on.");
  if (positionals.length !== 1) throw new Unsupported("Name one .kdenlive project.");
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
    openInKdenlive: existsSync(source + ".lock"),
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

export const KDENLIVE_VERTICAL_COPY_JS = String.raw`// Make a 9:16 copy of a saved Kdenlive project. Every video clip gets an
// ordinary Transform effect that fills the tall frame, so each one can still be
// nudged in Kdenlive. The original is only read.
import { existsSync, lstatSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, resolve } from "node:path";
import { parseArgs } from "node:util";

import { Element, Project, Unsupported, prop, requestArgs, toXml } from "./kdenlive_project.mjs";

const WIDTH = 1080;
const HEIGHT = 1920;
const TRANSFORMS = new Set(["qtblend", "affine", "frei0r.cairoaffineblend", "crop", "qtcrop"]);

function sourceSize(producer) {
  let width = Number(prop(producer, "meta.media.width"));
  let height = Number(prop(producer, "meta.media.height"));
  if (!width || !height) return null;
  const num = Number(prop(producer, "meta.media.sample_aspect_num"));
  const den = Number(prop(producer, "meta.media.sample_aspect_den"));
  if (num && den) width *= num / den;
  const index = prop(producer, "video_index") ?? "0";
  if (["90", "270", "-90"].includes(prop(producer, "meta.attr." + index + ".stream.rotate.markup")))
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
  const used = new Set([...project.root.walk()].filter((e) => e.tag === "filter").map((e) => e.get("id")));
  let number = 0;
  for (const { track, playlists } of project.tracks) {
    if (prop(track, "kdenlive:audio_track") === "1") continue;
    for (const playlist of playlists)
      for (const { element: entry, start } of project.items(playlist)) {
        if (entry.tag !== "entry") continue;
        const producer = project.byId.get(entry.get("producer"));
        if (!producer || producer.tag === "tractor") throw new Unsupported("Nested sequences are not supported yet.");
        number += 1;
        const label = { clip: number, at: project.clock.text(start), name: basename(prop(producer, "resource") || "title") };
        const size = sourceSize(producer);
        if (!size || prop(producer, "mlt_service") === "kdenlivetitle") {
          review.push({ ...label, why: "a title or generated clip keeps its own layout" });
          continue;
        }
        if (entry.all("filter").some((f) => TRANSFORMS.has(prop(f, "mlt_service")) && !prop(f, "internal_added"))) {
          review.push({ ...label, why: "already has its own position or crop" });
          continue;
        }
        const [x, y, w, h] = fill(size, perClip.get(number) ?? focus);
        let id = "vertical" + number;
        while (used.has(id)) id += "x";
        const settings = [
          ["mlt_service", "qtblend"], ["kdenlive_id", "qtblend"], ["rect", [x, y, w, h, "1.000000"].join(" ")],
          ["rotation", "0"], ["compositing", "0"], ["distort", "0"], ["rotate_center", "1"], ["kdenlive:collapsed", "0"],
        ];
        entry.children.push(new Element("filter", { id }, settings.map(([name, value]) => new Element("property", { name }, [value]))));
        framed.push({ ...label, x });
      }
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
  for (const element of project.root.walk())
    if (element.tag === "property" && element.get("name") === "kdenlive:docproperties.profile") element.text = "vertical_hd_" + fps;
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
  if (positionals.length !== 1) throw new Unsupported("Name one .kdenlive project.");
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
  const report = { framed, checkByHand: review, openInKdenlive: existsSync(source + ".lock"), output: null };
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
