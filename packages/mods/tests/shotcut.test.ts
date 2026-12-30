import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  SHOTCUT_CUT_PAUSES_MOD_ID as CUT,
  SHOTCUT_VERTICAL_COPY_MOD_ID as TALL,
  shotcutEditPrompt,
  syncShotcutMods,
} from "../desktop/ShotcutSupport.ts";

const prop = (name: string, value: string) =>
  `<property name="${name}">${value}</property>`;
const clip = (id: string, extra = "") =>
  `<chain id="${id}">${prop("resource", "talk.mp4")}${prop("mlt_service", "avformat-novalidate")}${prop("meta.media.width", "1280")}${prop("meta.media.height", "720")}${extra}</chain>`;
const playlist = (id: string, kind: string, name: string, body: string) =>
  `<playlist id="${id}">${prop(`shotcut:${kind}`, "1")}${prop("shotcut:name", name)}${body}</playlist>`;
const entry = (id: string) =>
  `<entry producer="${id}" in="00:00:00.000" out="00:00:19.960"/>`;
// A one second fade at the very start of the voice clip.
const fade = `<filter id="fade" in="00:00:00.000" out="00:00:19.960">${prop("mlt_service", "volume")}${prop("shotcut:filter", "fadeInVolume")}${prop("shotcut:animIn", "00:00:01.000")}${prop("level", "00:00:00.000=-60;00:00:01.000=0")}</filter>`;

function project(voiceFilters = "", timeline = "") {
  return `<?xml version="1.0"?><mlt><profile width="1280" height="720" frame_rate_num="25" frame_rate_den="1"/><producer id="black">${prop("mlt_service", "color")}</producer><playlist id="background"><entry producer="black" in="00:00:00.000" out="00:00:19.960"/></playlist>${clip("c0")}${playlist("playlist0", "video", "V1", entry("c0"))}${clip("c1", voiceFilters)}${playlist("playlist1", "audio", "A1", entry("c1"))}<tractor id="tractor0" out="00:00:19.960">${prop("shotcut", "1")}<properties name="shotcut:markers"><properties name="0">${prop("start", "00:00:10.000")}${prop("end", "00:00:10.000")}</properties></properties>${timeline}<track producer="background"/><track producer="playlist0"/><track producer="playlist1" hide="video"/></tractor></mlt>`;
}

async function install(order: readonly string[]) {
  const profile = mkdtempSync(join(tmpdir(), "shotcut-"));
  const enabled = new Set<string>();
  let state = { enabledMods: [] as string[] };
  for (const id of order) {
    enabled.add(id);
    state = (await syncShotcutMods(profile, enabled, state)) as typeof state;
  }
  return { profile, enabled, state };
}

// A renderer that keeps what it was given, and a detector that hears one pause.
function tools(folder: string, silence = "4\nsilence_end: 7") {
  const melt = join(folder, "melt");
  writeFileSync(
    melt,
    '#!/bin/sh\nfor a in "$@"; do case "$a" in avformat:*) head -c 4096 /dev/zero > "${a#avformat:}";; esac; done\n',
  );
  const ffmpeg = join(folder, "ffmpeg");
  writeFileSync(ffmpeg, `#!/bin/sh\necho "silence_start: ${silence}" >&2\n`);
  chmodSync(melt, 0o700);
  chmodSync(ffmpeg, 0o700);
  return ["--melt", melt, "--ffmpeg", ffmpeg];
}

const script = (path: string, args: string[]) =>
  JSON.parse(
    execFileSync(process.execPath, [path, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }),
  );

async function tool(voiceFilters = "", timeline = "") {
  const { profile } = await install([CUT, TALL]);
  const work = mkdtempSync(join(tmpdir(), "shotcut-project-"));
  const source = join(work, "talk.mlt");
  writeFileSync(source, project(voiceFilters, timeline));
  return {
    work,
    source,
    cut: join(profile, "AgentNative", CUT, "cut_pauses.mjs"),
    tall: join(profile, "AgentNative", TALL, "vertical_copy.mjs"),
  };
}

test("both install orders work and removing one keeps the other", async () => {
  for (const order of [
    [CUT, TALL],
    [TALL, CUT],
  ] as const) {
    const { profile, enabled, state } = await install(order);
    const cut = join(profile, "AgentNative", CUT, "cut_pauses.mjs");
    const tall = join(profile, "AgentNative", TALL, "vertical_copy.mjs");
    assert.ok(existsSync(cut) && existsSync(tall));
    assert.ok(enabled.delete(order[0]));
    await syncShotcutMods(profile, enabled, state);
    assert.equal(existsSync(cut), order[0] !== CUT);
    assert.equal(existsSync(tall), order[0] !== TALL);
  }
});

test("pauses are cut from every track in a copy and the original is untouched", async () => {
  const { work, source, cut, tall } = await tool();
  const report = script(cut, [source, ...tools(work)]);
  assert.equal(report.secondsRemoved, 2.68);
  assert.equal(readFileSync(source, "utf8"), project());
  const copy = readFileSync(report.output, "utf8");
  // Two pieces on each of the two tracks; the background stays one.
  assert.equal(copy.match(/<entry /g)?.length, 5);
  // Each piece has a source of its own.
  assert.equal(copy.match(/_cut\d/g)?.length, 4);
  // The marker and the background follow the shorter timeline.
  assert.match(copy, /name="start">00:00:07.320</);
  assert.match(copy, /producer="black" in="00:00:00.000" out="00:00:17.280"/);
  const both = script(tall, [report.output]);
  assert.ok(both.framed.length >= 1);
  const tallCopy = readFileSync(both.output, "utf8");
  assert.match(tallCopy, /width="1080" height="1920"/);
  assert.match(tallCopy, /affineSizePosition/);
});

test("a fade keeps its frames and stays with the first piece", async () => {
  // Silence from the very start: the fade's second must survive.
  const { work, source, cut } = await tool(fade);
  const start = script(cut, [source, ...tools(work, "0\nsilence_end: 3")]);
  assert.equal(start.secondsRemoved, 1.84);
  assert.equal(start.secondsKeptForTransitionsOrEffects, 1);
  const middle = script(cut, [
    source,
    "--output",
    join(work, "middle.mlt"),
    ...tools(work),
  ]);
  assert.equal(middle.secondsRemoved, 2.68);
  assert.equal(
    readFileSync(middle.output, "utf8").match(/fadeInVolume/g)?.length,
    1,
  );
});

test("only the chosen track is measured", async () => {
  const { work, source, cut } = await tool();
  const args = tools(work);
  writeFileSync(
    join(work, "melt"),
    `#!/bin/sh\ncase "$(cat "$1")" in *'producer="playlist1" hide="both"'*) ;; *) exit 7;; esac\nfor a in "$@"; do case "$a" in avformat:*) head -c 4096 /dev/zero > "\${a#avformat:}";; esac; done\n`,
  );
  assert.equal(
    script(cut, [source, "--voice-track", "V1", "--dry-run", ...args])
      .secondsRemoved,
    2.68,
  );
  assert.throws(() => script(cut, [source, "--voice-track", "A2", ...args]));
});

test("it refuses subtitles, locked tracks and other files", async () => {
  const { work, source, cut, tall } = await tool();
  const args = tools(work);
  writeFileSync(
    source,
    project(
      "",
      `<filter id="s">${prop("mlt_service", "subtitle_feed")}</filter>`,
    ),
  );
  assert.throws(() => script(cut, [source, ...args]));
  writeFileSync(
    source,
    project().replace(
      prop("shotcut:name", "V1"),
      prop("shotcut:name", "V1") + prop("shotcut:lock", "1"),
    ),
  );
  assert.throws(() => script(cut, [source, ...args]));
  writeFileSync(join(work, "talk.kdenlive"), project());
  assert.throws(() => script(tall, [join(work, "talk.kdenlive"), "--dry-run"]));
});

test("the whole prompt fits Desktop's limit with the safety rules first", () => {
  const home = "/Users/averyveryverylongusername/Library/Application Support";
  const prompt = shotcutEditPrompt(
    `${home}/Sample Desktop/native-apps/shotcut/profile/AgentNative`,
    "/Applications/Sample Desktop.app/Contents/MacOS/Sample Desktop",
  );
  assert.ok(prompt.length < 1600, String(prompt.length));
  assert.ok(prompt.indexOf("never edit") < 120);
  assert.match(prompt, /never close, quit or relaunch Shotcut/);
  assert.match(prompt, /\.mlt file/);
});
