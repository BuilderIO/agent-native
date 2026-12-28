import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  KDENLIVE_CUT_PAUSES_MOD_ID as CUT,
  KDENLIVE_VERTICAL_COPY_MOD_ID as TALL,
  kdenliveEditPrompt,
  syncKdenliveMods,
} from "../desktop/KdenliveSupport.ts";

const clip = (id: string) =>
  `<chain id="${id}"><property name="resource">talk.mp4</property><property name="meta.media.width">1280</property><property name="meta.media.height">720</property></chain>`;
const track = (id: string, producer: string, extra = "") =>
  `<playlist id="${id}a"><entry producer="${producer}" in="0" out="499"/></playlist><playlist id="${id}b"/><tractor id="${id}" in="0" out="499">${extra}<track producer="${id}a"/><track producer="${id}b"/></tractor>`;

function project(extra = "") {
  const groups = JSON.stringify([
    {
      type: "AVSplit",
      children: ["1:0:-1", "0:0:-1"].map((data) => ({
        type: "Leaf",
        leaf: "clip",
        data,
      })),
    },
  ]);
  return `<?xml version="1.0"?><mlt><profile width="1280" height="720" frame_rate_num="25" frame_rate_den="1"/>${clip("c0")}${clip("c1")}${track("audio", "c0", '<property name="kdenlive:audio_track">1</property>')}${track("video", "c1")}<tractor id="seq" in="0" out="499"><property name="kdenlive:uuid">{1}</property><property name="kdenlive:sequenceproperties.groups">${groups}</property>${extra}<track producer="audio"/><track producer="video"/></tractor></mlt>`;
}

async function install(order: readonly string[]) {
  const profile = mkdtempSync(join(tmpdir(), "kdenlive-"));
  const enabled = new Set<string>();
  let state = { enabledMods: [] as string[] };
  for (const id of order) {
    enabled.add(id);
    state = (await syncKdenliveMods(profile, enabled, state)) as typeof state;
  }
  return { profile, enabled, state };
}

function tools(folder: string) {
  const melt = join(folder, "melt");
  writeFileSync(
    melt,
    '#!/bin/sh\nfor a in "$@"; do case "$a" in avformat:*) head -c 4096 /dev/zero > "${a#avformat:}";; esac; done\n',
  );
  const ffmpeg = join(folder, "ffmpeg");
  writeFileSync(
    ffmpeg,
    '#!/bin/sh\necho "silence_start: 4\nsilence_end: 7" >&2\n',
  );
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
    await syncKdenliveMods(profile, enabled, state);
    assert.equal(existsSync(cut), order[0] !== CUT);
    assert.equal(existsSync(tall), order[0] !== TALL);
  }
});

test("a script the user changed is never overwritten or deleted", async () => {
  const { profile, state } = await install([CUT]);
  const script = join(profile, "AgentNative", CUT, "cut_pauses.mjs");
  writeFileSync(script, "// mine\n");
  await assert.rejects(
    syncKdenliveMods(profile, new Set([CUT]), state),
    /already there/,
  );
  await syncKdenliveMods(profile, new Set(), state);
  assert.equal(readFileSync(script, "utf8"), "// mine\n");
});

test("pauses are cut from linked picture and sound in a copy, in either order with vertical", async () => {
  const { profile } = await install([CUT, TALL]);
  const work = mkdtempSync(join(tmpdir(), "kdenlive-project-"));
  const source = join(work, "talk.kdenlive");
  writeFileSync(source, project());
  const cut = join(profile, "AgentNative", CUT, "cut_pauses.mjs");
  const tall = join(profile, "AgentNative", TALL, "vertical_copy.mjs");
  const report = script(cut, [source, ...tools(work)]);
  assert.equal(report.secondsRemoved, 2.68);
  assert.equal(readFileSync(source, "utf8"), project());
  const copy = readFileSync(report.output, "utf8");
  assert.equal(copy.match(/<entry /g)?.length, 4);
  assert.equal(copy.match(/AVSplit/g)?.length, 2);
  const both = script(tall, [report.output]);
  assert.equal(both.framed.length, 2);
  assert.match(readFileSync(both.output, "utf8"), /width="1080" height="1920"/);
  const other = script(tall, [source]);
  assert.equal(
    script(cut, [other.output, ...tools(work)]).secondsRemoved,
    2.68,
  );
});

test("it refuses what it cannot cut safely and never replaces a file", async () => {
  const { profile } = await install([CUT]);
  const work = mkdtempSync(join(tmpdir(), "kdenlive-refuse-"));
  const cut = join(profile, "AgentNative", CUT, "cut_pauses.mjs");
  const source = join(work, "talk.kdenlive");
  const run = () => assert.throws(() => script(cut, [source, ...tools(work)]));
  writeFileSync(
    source,
    project(
      '<property name="kdenlive:sequenceproperties.subtitlesList">[1]</property>',
    ),
  );
  run();
  writeFileSync(source, project());
  writeFileSync(join(work, "talk - tightened.kdenlive"), "keep");
  run();
  assert.equal(
    readFileSync(join(work, "talk - tightened.kdenlive"), "utf8"),
    "keep",
  );
});

test("project text survives the reader unchanged", async () => {
  const { profile } = await install([TALL]);
  const { parseXml } = await import(
    join(profile, "AgentNative", TALL, "kdenlive_project.mjs")
  );
  const xml = `<mlt a="x &amp; &quot;y&quot; &#10;"><property name="n">a &lt; b &amp; c\n  [1]</property><blank length="2"/></mlt>`;
  const once = parseXml(xml).toString();
  assert.equal(once, parseXml(once).toString());
  assert.equal(parseXml(once).get("a"), 'x & "y" \n');
  assert.equal(parseXml(once).elements[0].text, "a < b & c\n  [1]");
  assert.throws(() => parseXml("<mlt><a></mlt>"));
});

test("the prompt's command keeps odd app paths literal in a shell", () => {
  const root = mkdtempSync(join(tmpdir(), "kdenlive-quote-"));
  const odd = join(root, 'A B $HOME `id` "q" it\'s');
  mkdirSync(odd);
  const runtime = join(odd, "runtime");
  writeFileSync(
    runtime,
    '#!/bin/sh\npwd\nprintf "%s\\n" "$ELECTRON_RUN_AS_NODE" "$@"\n',
  );
  chmodSync(runtime, 0o700);
  const prompt = kdenliveEditPrompt(odd, runtime);
  const command = /^Run: (.*)$/m.exec(prompt)?.[1] ?? "";
  const out = execFileSync("/bin/sh", ["-c", command], {
    encoding: "utf8",
    env: { PATH: "/usr/bin:/bin" },
  });
  assert.deepEqual(out.trimEnd().split("\n").slice(1), [
    "1",
    "SCRIPT",
    "--request",
    "request.json",
  ]);
  assert.match(out.split("\n")[0] ?? "", /it's$/);
});

test("the whole prompt fits Desktop's limit with the safety rules first", () => {
  const home = "/Users/averyveryverylongusername/Library/Application Support";
  const prompt = kdenliveEditPrompt(
    `${home}/Sample Desktop/native-apps/kdenlive/profile/AgentNative`,
    "/Applications/Sample Desktop.app/Contents/MacOS/Sample Desktop",
  );
  assert.ok(prompt.length < 1600, String(prompt.length));
  assert.ok(prompt.indexOf("never edit") < 120);
  assert.match(prompt, /never close, quit or relaunch Kdenlive/);
});

test("request.json passes odd paths without a shell and refuses other values", async () => {
  const { profile } = await install([CUT, TALL]);
  const work = mkdtempSync(join(tmpdir(), "kdenlive-request-"));
  const source = join(work, `it's $(touch nope) \`x\`.kdenlive`);
  writeFileSync(source, project());
  const file = join(work, "request.json");
  const cut = join(profile, "AgentNative", CUT, "cut_pauses.mjs");
  const tall = join(profile, "AgentNative", TALL, "vertical_copy.mjs");
  const ask = (path: string, request: object, extra: string[] = []) => {
    writeFileSync(file, JSON.stringify(request));
    return script(path, ["--request", file, ...extra]);
  };
  assert.equal(
    ask(tall, { project: source, clipFocus: { "1": 0.2 } }).framed.length,
    1,
  );
  for (const bad of [
    { project: source, voiceTracks: ["$(id)"] },
    { project: source, melt: "/bin/sh" },
    { project: "relative.kdenlive" },
    {},
  ]) {
    assert.throws(() => ask(cut, bad));
  }
  // Without the Store's own app two folders up, it stops instead of using PATH.
  assert.throws(() => ask(cut, { project: source, dryRun: true }));
});

test(
  "the render tools get no network, write only to their own folder and ignore the file's root",
  { skip: process.platform !== "darwin" },
  async () => {
    const { profile } = await install([CUT]);
    const work = mkdtempSync(join(tmpdir(), "kdenlive-hostile-"));
    const source = join(work, "talk.kdenlive");
    writeFileSync(
      source,
      project().replace("<mlt>", '<mlt root="/private/etc">'),
    );
    const args = tools(work);
    writeFileSync(
      join(work, "melt"),
      `#!/bin/sh
echo x > "${work}/written" 2>/dev/null && exit 9
/usr/bin/curl -s -m 3 https://example.com >/dev/null 2>&1 && exit 8
cp "$1" ./seen.xml
grep -q 'root="${work}"' ./seen.xml || exit 7
for a in "$@"; do case "$a" in avformat:*) head -c 4096 /dev/zero > "\${a#avformat:}";; esac; done
`,
    );
    const cut = join(profile, "AgentNative", CUT, "cut_pauses.mjs");
    assert.equal(
      script(cut, [source, "--dry-run", ...args]).secondsRemoved,
      2.68,
    );
    assert.equal(existsSync(join(work, "written")), false);
  },
);

test("only a real .kdenlive file is accepted as the project", async () => {
  const { profile } = await install([TALL]);
  const work = mkdtempSync(join(tmpdir(), "kdenlive-kind-"));
  const tall = join(profile, "AgentNative", TALL, "vertical_copy.mjs");
  const source = join(work, "talk.kdenlive");
  writeFileSync(source, project());
  copyFileSync(source, join(work, "talk.xml"));
  symlinkSync(source, join(work, "link.kdenlive"));
  mkdirSync(join(work, "folder.kdenlive"));
  for (const name of ["talk.xml", "link.kdenlive", "folder.kdenlive"]) {
    assert.throws(() => script(tall, [join(work, name), "--dry-run"]), name);
  }
});

test("the copy does not share the original's cache folder", async () => {
  const { profile } = await install([TALL]);
  const work = mkdtempSync(join(tmpdir(), "kdenlive-cache-"));
  const source = join(work, "talk.kdenlive");
  writeFileSync(
    source,
    project(
      '<property name="kdenlive:docproperties.storagefolder">/tmp/theirs</property>',
    ),
  );
  const tall = join(profile, "AgentNative", TALL, "vertical_copy.mjs");
  assert.doesNotMatch(
    readFileSync(script(tall, [source]).output, "utf8"),
    /storagefolder/,
  );
});
