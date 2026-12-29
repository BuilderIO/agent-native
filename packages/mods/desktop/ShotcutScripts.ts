// @effect-diagnostics nodeBuiltinImport:off -- Electron main installs and removes the Shotcut helper scripts in a private profile.
// Shotcut projects are MLT XML, so the shared MLT tools work on a copy of the
// saved project.

export const SHOTCUT_PROJECT_JS = String.raw`// A saved Shotcut project: its timeline, what must not be cut, and how to edit a copy.
// https://www.shotcut.org/notes/mltxml-annotations/
import { lstatSync, readFileSync } from "node:fs";

import { Clock, Element, Unsupported, merge, parseXml, prop, setProp, shifted, subtract } from "./mlt.mjs";

export const app = { name: "Shotcut", extension: "mlt", bundle: "Shotcut.app" };

const GENERATED = /^(color|colour|noise|tone|count|xml|glaxnimate|kdenlivetitle|frei0r[.].*)$/;
const TRANSFORMS = new Set(["qtblend", "affine", "frei0r.cairoaffineblend", "crop", "qtcrop", "movit.rect"]);
const animated = (effect) => effect.all("property").some((p) => p.text.includes(";"));
const isFade = (effect) => (prop(effect, "shotcut:filter") ?? "").startsWith("fade");

export class Project {
  constructor(path) {
    if (!/\.mlt$/i.test(path) || !lstatSync(path, { throwIfNoEntry: false })?.isFile())
      throw new Unsupported("Name a .mlt project file, not a link or a folder.");
    this.root = parseXml(readFileSync(path, "utf8"));
    const profile = this.root.all("profile")[0];
    if (this.root.tag !== "mlt" || !profile) throw new Unsupported("This is not a Shotcut project.");
    this.clock = new Clock(profile);
    this.byId = new Map(this.root.elements.filter((e) => e.get("id")).map((e) => [e.get("id"), e]));
    const timeline = this.timeline(this.root);
    if (!timeline) throw new Unsupported("This project has no timeline. Add clips to the Timeline in Shotcut and save.");
    this.sequence = timeline;
    this.tracks = [];
    for (const reference of timeline.all("track")) {
      const track = this.byId.get(reference.get("producer"));
      // The black background and the source bin are not timeline tracks.
      if (track?.tag !== "playlist" || (prop(track, "shotcut:video") !== "1" && prop(track, "shotcut:audio") !== "1")) continue;
      this.tracks.push({ reference, track, playlists: [track] });
    }
    if (!this.tracks.length) throw new Unsupported("The timeline has no tracks.");
  }

  timeline(root) {
    const found = root.all("tractor").filter((e) => prop(e, "shotcut") !== undefined);
    if (found.length > 1) throw new Unsupported("Projects with more than one timeline are not supported yet.");
    return found[0];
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
    for (const { track } of this.tracks)
      for (const { element, start, length } of this.items(track))
        if (element.tag === "entry") total = Math.max(total, start + length);
    return total;
  }

  hasSubtitles() {
    for (const e of this.root.walk())
      if (e.tag === "filter" && ["subtitle_feed", "avfilter.subtitles"].includes(prop(e, "mlt_service"))) return true;
    return false;
  }

  clipSource(entry) {
    const source = this.byId.get(entry.get("producer"));
    if (!source) throw new Unsupported("The timeline names a clip that is not in the project.");
    if (source.tag === "playlist" || (source.tag === "tractor" && !prop(source, "shotcut:transition")))
      throw new Unsupported("Nested timelines are not supported yet.");
    return source;
  }

  // Frames that must not be removed: transitions, fades and animated effects.
  protectedRanges() {
    if (this.hasSubtitles()) throw new Unsupported("Timelines with subtitles are not supported yet.");
    const ranges = [];
    for (const container of [this.sequence, ...this.tracks.map((t) => t.track)])
      for (const effect of container.all("filter")) {
        if (animated(effect)) throw new Unsupported("Keyframed track or output effects are not supported yet.");
        const [low, high] = ["in", "out"].map((end) => this.clock.frames(effect.get(end)));
        // An effect on part of the timeline keeps its own stretch.
        if (high !== undefined && ((low ?? 0) > 0 || high + 1 < this.duration())) ranges.push([low ?? 0, high + 1]);
      }
    for (const { track } of this.tracks) {
      if (prop(track, "shotcut:lock") === "1") throw new Unsupported("Unlock every track first. A locked track cannot be cut.");
      for (const { element, start, length } of this.items(track)) {
        if (element.tag !== "entry") continue;
        const source = this.clipSource(element);
        if (source.tag === "tractor") ranges.push([start, start + length]);
        else ranges.push(...this.effectRanges(source, element, start, length));
      }
    }
    return merge(ranges);
  }

  // Fades and animations keep their own frames; steady effects can be split freely.
  effectRanges(source, entry, start, length) {
    const ranges = [];
    const first = this.clock.frames(entry.get("in"));
    const last = first + length - 1;
    for (const effect of source.all("filter")) {
      const low = this.clock.frames(effect.get("in"));
      const high = this.clock.frames(effect.get("out"));
      const head = this.clock.frames(prop(effect, "shotcut:animIn")) || 0;
      const tail = this.clock.frames(prop(effect, "shotcut:animOut")) || 0;
      const from = Math.max(low === undefined ? 0 : low - first, 0);
      const to = Math.min(high === undefined ? length : high - first + 1, length);
      if (head) ranges.push([start + from, start + Math.min(from + head, length)]);
      if (tail) ranges.push([start + Math.max(to - tail, 0), start + to]);
      if (head || tail) continue;
      const partial = (low !== undefined && low > first) || (high !== undefined && high < last);
      if (animated(effect) || partial || (isFade(effect) && high !== undefined)) ranges.push([start + from, start + to]);
    }
    return ranges;
  }

  // Map V1, A1... or a track's own name to track indexes.
  voiceTracks(names) {
    const labels = new Map();
    this.tracks.forEach(({ track }, index) => {
      const name = prop(track, "shotcut:name");
      if (name) labels.set(name.toLowerCase(), index);
    });
    return new Set(names.map((name) => {
      const index = labels.get(name.toLowerCase());
      if (index === undefined) throw new Unsupported("No track called " + name + ". Found: " + [...labels.keys()].join(", ").toUpperCase());
      return index;
    }));
  }

  // A copy of the timeline that plays only the chosen tracks, to measure silence.
  probe(voice, folder) {
    const probe = this.root.clone();
    // Media paths are relative to the project's own folder. Never the root
    // written in the file, which could point anywhere.
    probe.set("root", folder);
    // Shotcut names its source bin as what to play; measure the timeline.
    delete probe.attrs.producer;
    if (voice) {
      const silent = new Set(this.tracks.filter((_, i) => !voice.has(i)).map((t) => t.reference.get("producer")));
      for (const reference of this.timeline(probe).all("track"))
        if (silent.has(reference.get("producer"))) reference.set("hide", "both");
    }
    return probe;
  }

  openState() {
    return {};
  }

  apply(cuts) {
    const uses = new Map();
    for (const element of this.root.walk())
      if (element.tag === "entry" || element.tag === "track") {
        const id = element.get("producer");
        uses.set(id, (uses.get(id) ?? 0) + 1);
      }
    let copies = 0;
    for (const { track } of this.tracks) {
      const rebuilt = [];
      let gap = 0;
      for (const { element, start, length } of this.items(track)) {
        const kept = subtract(start, start + length, cuts);
        if (element.tag === "blank") {
          gap += kept.reduce((sum, [low, high]) => sum + high - low, 0);
          continue;
        }
        if (!kept.length) continue;
        if (gap) rebuilt.push(new Element("blank", { length: this.clock.text(gap) }));
        gap = 0;
        const source = this.clipSource(element);
        const first = this.clock.frames(element.get("in"));
        const last = first + length - 1;
        const whole = kept.length === 1 && kept[0][0] === start && kept[0][1] === start + length;
        // A clip that is split gets one source of its own per piece, so each
        // piece keeps only its own fades. A shared source is left as it was.
        const original = source.clone();
        kept.forEach(([low, high], piece) => {
          const part = element.clone();
          const from = first + low - start;
          const to = first + high - start - 1;
          part.set("in", this.clock.text(from));
          part.set("out", this.clock.text(to));
          if (!whole) {
            let own = source;
            if (piece > 0 || uses.get(source.get("id")) > 1) {
              own = original.clone();
              let id = source.get("id") + "_cut" + ++copies;
              while (this.byId.has(id)) id += "x";
              own.set("id", id);
              this.byId.set(id, own);
              this.root.children.splice(this.root.children.indexOf(track), 0, own);
              part.set("producer", id);
            }
            this.fitEffects(own, first, last, from, to);
          }
          rebuilt.push(part);
        });
      }
      const others = track.elements.filter((c) => c.tag !== "entry" && c.tag !== "blank");
      track.children = [...others, ...rebuilt];
    }
    this.moveEffects(cuts);
    this.moveMarkers(cuts);
    this.resize();
  }

  // Keep each effect's range on its piece: a fade in stays with the first piece
  // of a clip and a fade out with the last.
  fitEffects(source, first, last, from, to) {
    source.children = source.children.filter((child) => {
      if (!(child instanceof Element) || child.tag !== "filter") return true;
      const low = this.clock.frames(child.get("in"));
      const high = this.clock.frames(child.get("out"));
      const head = this.clock.frames(prop(child, "shotcut:animIn")) || 0;
      const tail = this.clock.frames(prop(child, "shotcut:animOut")) || 0;
      if (head && !tail && from > (low ?? first)) return false;
      if (tail && !head && to < (high ?? last)) return false;
      // Both ends animate but this piece holds only one of them.
      if (head && from > (low ?? first)) setProp(child, "shotcut:animIn", this.clock.text(0));
      if (tail && to < (high ?? last)) setProp(child, "shotcut:animOut", this.clock.text(0));
      if (low !== undefined && low <= first) child.set("in", this.clock.text(from));
      if (high !== undefined && high >= last) child.set("out", this.clock.text(to));
      return (low === undefined || low <= to) && (high === undefined || high >= from);
    });
  }

  // Effects on a track or on the output follow the frames they were set on.
  moveEffects(cuts) {
    for (const container of [this.sequence, ...this.tracks.map((t) => t.track)])
      for (const effect of container.all("filter")) {
        const low = this.clock.frames(effect.get("in"));
        const high = this.clock.frames(effect.get("out"));
        if (low !== undefined) effect.set("in", this.clock.text(shifted(low, cuts)));
        if (high !== undefined) effect.set("out", this.clock.text(Math.max(shifted(high + 1, cuts) - 1, 0)));
      }
  }

  moveMarkers(cuts) {
    for (const list of this.sequence.all("properties")) {
      if (list.get("name") !== "shotcut:markers") continue;
      for (const marker of list.all("properties"))
        for (const end of ["start", "end"]) {
          const value = prop(marker, end);
          if (value !== undefined) setProp(marker, end, this.clock.text(shifted(this.clock.frames(value), cuts)));
        }
    }
  }

  resize() {
    const total = this.duration();
    const last = this.clock.text(Math.max(total - 1, 0));
    if (this.sequence.get("out") !== undefined) this.sequence.set("out", last);
    const background = this.byId.get("background");
    for (const entry of background?.all("entry") ?? []) entry.set("out", last);
    const black = this.byId.get("black");
    if (black?.get("out") !== undefined) black.set("out", last);
    if (black) setProp(black, "length", this.clock.text(total));
  }

  newIdentity() {}

  // Every picture on a video track, in the order the vertical copy numbers them.
  *videoClips() {
    const seen = new Set();
    for (const { track } of this.tracks) {
      if (prop(track, "shotcut:video") !== "1") continue;
      for (const { element: entry, start } of this.items(track)) {
        if (entry.tag !== "entry") continue;
        const source = this.clipSource(entry);
        // A transition shows two sources of its own.
        const sources = source.tag === "tractor" ? source.all("track").map((t) => this.byId.get(t.get("producer"))) : [source];
        for (const producer of sources) {
          // A sound file on a video track has no picture to frame.
          if (!producer || seen.has(producer) || prop(producer, "video_index") === "-1") continue;
          seen.add(producer);
          yield { entry, producer, start };
        }
      }
    }
  }

  isGenerated(producer) {
    return GENERATED.test(prop(producer, "mlt_service") ?? "");
  }

  hasOwnFrame({ producer }) {
    return producer.all("filter").some((f) =>
      TRANSFORMS.has(prop(f, "mlt_service")) || /sizeposition|crop/i.test(prop(f, "shotcut:filter") ?? ""));
  }

  // Shotcut's own Size, Position & Rotate filter.
  addFrame({ producer }, rect, number) {
    this.filterIds ??= new Set([...this.root.walk()].filter((e) => e.tag === "filter").map((e) => e.get("id")));
    let id = "vertical" + number;
    while (this.filterIds.has(id)) id += "x";
    const settings = [
      ["background", "color:#00000000"], ["mlt_service", "affine"], ["shotcut:filter", "affineSizePosition"],
      ["transition.fill", "1"], ["transition.distort", "0"], ["transition.rect", [...rect, "1"].join(" ")],
      ["transition.valign", "middle"], ["transition.halign", "center"], ["transition.threads", "0"],
      ["transition.fix_rotate_x", "0"],
    ];
    producer.children.push(new Element("filter", { id }, settings.map(([name, value]) => new Element("property", { name }, [value]))));
  }

  setProfileName() {}
}
`;
