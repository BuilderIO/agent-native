// @effect-diagnostics nodeBuiltinImport:off -- Electron main installs and removes the Kdenlive helper scripts in a private profile.
// Kdenlive has no plug-in API and no live control on macOS, so the shared MLT
// tools work on a copy of the saved project.

export const KDENLIVE_PROJECT_JS = String.raw`// A saved Kdenlive project: its timeline, what must not be cut, and how to edit a copy.
import { existsSync, lstatSync, readFileSync } from "node:fs";

import { Clock, Element, Unsupported, merge, parseXml, prop, setProp, shifted, subtract } from "./mlt.mjs";

export const app = { name: "Kdenlive", extension: "kdenlive", bundle: "kdenlive.app" };

const TRANSFORMS = new Set(["qtblend", "affine", "frei0r.cairoaffineblend", "crop", "qtcrop"]);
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

  // A copy of the timeline that plays only the chosen tracks, to measure silence.
  probe(voice, folder) {
    const probe = this.root.clone();
    // Kdenlive stores media paths relative to the project's own folder.
    // Never the root written in the file, which could point anywhere.
    probe.set("root", folder);
    if (voice) {
      const keep = new Set([...voice].map((i) => this.tracks[i].reference.get("producer")));
      const audible = new Set(this.tracks.map((t) => t.reference.get("producer")));
      for (const tractor of probe.all("tractor"))
        if (audible.has(tractor.get("id")) && !keep.has(tractor.get("id")))
          for (const reference of tractor.all("track")) reference.set("hide", "both");
    }
    return probe;
  }

  openState(source) {
    return { openInKdenlive: existsSync(source + ".lock") };
  }

  // Every clip on a video track, in the order the vertical copy numbers them.
  *videoClips() {
    for (const { track, playlists } of this.tracks) {
      if (prop(track, "kdenlive:audio_track") === "1") continue;
      for (const playlist of playlists)
        for (const { element: entry, start } of this.items(playlist)) {
          if (entry.tag !== "entry") continue;
          const producer = this.byId.get(entry.get("producer"));
          if (!producer || producer.tag === "tractor") throw new Unsupported("Nested sequences are not supported yet.");
          yield { entry, producer, start };
        }
    }
  }

  isGenerated(producer) {
    return prop(producer, "mlt_service") === "kdenlivetitle";
  }

  hasOwnFrame({ entry }) {
    return entry.all("filter").some((f) => TRANSFORMS.has(prop(f, "mlt_service")) && !prop(f, "internal_added"));
  }

  addFrame({ entry }, rect, number) {
    this.filterIds ??= new Set([...this.root.walk()].filter((e) => e.tag === "filter").map((e) => e.get("id")));
    let id = "vertical" + number;
    while (this.filterIds.has(id)) id += "x";
    const settings = [
      ["mlt_service", "qtblend"], ["kdenlive_id", "qtblend"], ["rect", [...rect, "1.000000"].join(" ")],
      ["rotation", "0"], ["compositing", "0"], ["distort", "0"], ["rotate_center", "1"], ["kdenlive:collapsed", "0"],
    ];
    entry.children.push(new Element("filter", { id }, settings.map(([name, value]) => new Element("property", { name }, [value]))));
  }

  setProfileName(fps) {
    for (const element of this.root.walk())
      if (element.tag === "property" && element.get("name") === "kdenlive:docproperties.profile") element.text = "vertical_hd_" + fps;
  }
}
`;
