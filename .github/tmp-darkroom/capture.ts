import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { once } from "node:events";
import { copyFileSync, cpSync, readFileSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as wait } from "node:timers/promises";

import { readModPackage } from "../../packages/mods/desktop/modPackage.ts";

const tmp = process.env.RUNNER_TEMP!;
const scene = join(tmp, "scene");
const out = join(tmp, "evidence");
const cli = resolve("packages/mods/dist/cli.js");
const catalog = resolve("packages/mods/dist/catalog.json");
const id = "photocraft-darkroom";
const port = 17878;
const authFile = join(tmp, "control.token");

function invoke(...args: string[]) {
  return JSON.parse(
    execFileSync(process.execPath, [cli, ...args, "--json"], {
      cwd: tmp,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
      env: {
        ...process.env,
        PHOTOCRAFT_CONTROL_PORT: String(port),
        PHOTOCRAFT_CONTROL_TOKEN_FILE: authFile,
        PHOTOCRAFT_AUTOMATION_READ_ROOT: scene,
        PHOTOCRAFT_AUTOMATION_WRITE_ROOT: scene,
      },
    }),
  );
}

async function connect() {
  for (let attempt = 0; attempt < 60; attempt++) {
    const socket = createConnection(port, "127.0.0.1");
    try {
      await once(socket, "connect");
      return socket;
    } catch (e) {
      socket.destroy();
      if ((e as NodeJS.ErrnoException).code !== "ECONNREFUSED") throw e;
      await wait(500);
    }
  }
  throw Error("PhotoCraft did not start its control server");
}

async function record() {
  const socket = await connect();
  socket.setTimeout(65000, () => socket.destroy());
  const lines = createInterface({ input: socket })[Symbol.asyncIterator]();
  let sequence = 0;
  async function call(method: string, params = {}) {
    const id = ++sequence;
    socket.write(JSON.stringify({ id, method, params }) + "\n");
    const reply = JSON.parse((await lines.next()).value);
    assert.equal(reply.id, id);
    assert.ok(reply.ok, "PhotoCraft refused " + method);
    return reply.result;
  }
  try {
    const clientNonce = randomBytes(32).toString("hex");
    const { serverNonce, serverProof } = await call("auth.challenge", {
      clientNonce,
    });
    const token = readFileSync(authFile, "utf8").trim();
    const proof = (side: string) =>
      createHmac("sha256", token)
        .update(
          ["photocraft-control-v1 " + side, clientNonce, serverNonce].join(
            "\n",
          ),
        )
        .digest("hex");
    assert.ok(serverProof === proof("server"), "Unexpected control server");
    await call("auth", { proof: proof("client") });
    const scale = (await call("ui.inspect")).window.pixelsPerPoint;
    await call("ui.resize", {
      width: Math.round(2400 / scale),
      height: Math.round(1500 / scale),
    });
    await wait(800);
    await call("app.open", { path: "Moraine Lake.jpg" });
    await wait(1800);
    assert.ok((await call("ui.inspect")).document);
    // Warm the sunlit peaks without losing the cooler shadows in the lake.
    const grade = {
      shadows: [-3, 0, 4],
      midtones: [5, 0, -4],
      highlights: [7, 0, -6],
      preserveLuminosity: true,
    };
    await call("engine.execute", {
      command: "layer.newAdjustmentLayer.colorBalance",
      params: grade,
    });
    const verifyGrade = async () => {
      const { document } = await call("ui.inspect");
      assert.equal(document.layers.length, 2);
      assert.deepEqual(document.layers[0].adjustment.params, grade);
    };
    await verifyGrade();
    const menu = await call("ui.menu.list");
    assert.ok(
      menu.some(
        (item: { id: string; enabled: boolean }) =>
          item.id === "window.workspace.darkroom" && item.enabled,
      ),
    );
    const select = async (dark: boolean) => {
      await call("ui.menu.invoke", {
        id: "window.workspace." + (dark ? "darkroom" : "essentials"),
      });
      await wait(150);
      await call("ui.menu.invoke", {
        id: dark ? "view.fillScreen" : "view.fitOnScreen",
      });
    };
    const shot = async (path: string) => {
      await call("ui.screenshot", { path });
      const png = readFileSync(join(scene, path));
      assert.ok(
        png.readUInt32BE(16) >= 2398 && png.readUInt32BE(20) >= 1498,
        "Expected a double-resolution window",
      );
    };
    await select(false);
    await wait(900);
    await shot("before.png");
    await select(true);
    await wait(1200);
    await shot("after.png");
    for (const name of ["before.png", "after.png"])
      copyFileSync(join(scene, name), join(out, name));

    // Timestamp each capture of the live window.
    const frames: { path: string; time: number }[] = [];
    const start = performance.now();
    let stage = 0;
    while (performance.now() - start < 6000) {
      const elapsed = performance.now() - start;
      if (stage === 0 && elapsed >= 1250) {
        await select(false);
        stage++;
      }
      if (stage === 1 && elapsed >= 3500) {
        await select(true);
        stage++;
      }
      const path = "frame-" + frames.length + ".png";
      await shot(path);
      frames.push({ path, time: elapsed });
    }
    assert.ok(stage === 2 && frames.length >= 12);
    await verifyGrade();
    const list = frames.map(
      ({ path, time }, i) =>
        "file " +
        path +
        "\nduration " +
        (((frames[i + 1]?.time ?? 6000) - time) / 1000).toFixed(5),
    );
    list.push("file " + frames.at(-1)!.path);
    writeFileSync(join(scene, "take.txt"), list.join("\n") + "\n");
    copyFileSync(join(scene, frames[0]!.path), join(out, "promo.png"));
    console.log("Recorded", frames.length, "live frames");
  } finally {
    socket.destroy();
  }
}

const start = Date.now();
const launched = invoke("photocraft", id);
assert.equal(launched.state, "started");
console.log(
  "First install, release build and launch (seconds)",
  (Date.now() - start) / 1000,
);
try {
  assert.equal(launched.mod, id);
  await record();
} finally {
  process.kill(launched.pid, "SIGTERM");
  const args = ["--repo", launched.root];
  const initial = invoke("status", ...args);
  assert.deepEqual(
    initial.mods.map((m: { id: string }) => m.id),
    [id],
  );
  const remove = () => {
    const removed = invoke("remove", id, ...args);
    assert.equal(removed.mods.length, 0);
    assert.equal(removed.payload, initial.stock);
    execFileSync(
      "git",
      [
        "diff",
        "--exit-code",
        "HEAD",
        removed.commit,
        "--",
        ".",
        ":(exclude).agent-native/mods.lock.json",
      ],
      { cwd: launched.root },
    );
  };
  remove();
  const added = invoke("add", id, "--catalog", catalog, ...args);
  assert.equal(added.payload, initial.payload);
  remove();
  writeFileSync(
    join(out, "source.txt"),
    "One-command launch, remove, add and remove passed. Both removals reproduced the pinned recipe tree.\n",
  );
}
const video = join(out, "demo.mp4");
execFileSync(
  "ffmpeg",
  [
    "-v",
    "error",
    "-f",
    "concat",
    "-i",
    "take.txt",
    "-t",
    "6",
    "-map",
    "0:v:0",
    "-an",
    "-map_metadata",
    "-1",
    "-vf",
    "fps=24,scale=1200:750,setsar=1",
    "-c:v",
    "libx264",
    "-profile:v",
    "high",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "19",
    "-maxrate",
    "1800k",
    "-bufsize",
    "900k",
    "-movflags",
    "+faststart",
    video,
  ],
  { cwd: scene },
);
// Verify the recorded clip with the same reader used to generate the Store pins.
const candidate = join(tmp, "candidate", "photocraft", id);
cpSync(resolve("mods/photocraft", id), candidate, { recursive: true });
const manifest = join(candidate, "mod.json");
copyFileSync(video, join(candidate, "assets/demo.mp4"));
writeFileSync(
  manifest,
  JSON.stringify({
    ...JSON.parse(readFileSync(manifest, "utf8")),
    video: "assets/demo.mp4",
  }),
);
assert.deepEqual(readModPackage(candidate).videoSize, {
  width: 1200,
  height: 750,
});
