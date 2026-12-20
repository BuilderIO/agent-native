const fs = require("fs"),
  { chromium } = require("playwright-core"),
  out = (process.env.FIGEXPORTS_DIR || __dirname) + "/",
  source = fs.readFileSync(out + "Figma/shop.svg", "base64");
(async () => {
  const ctx = await chromium.launchPersistentContext("", {
    viewport: { width: 1400, height: 950 },
    channel: "chrome",
    headless: false,
    args: [
      "--force-device-scale-factor=1",
      "--host-resolver-rules=MAP pencil.test 127.0.0.1",
      "--no-proxy-server",
      "--disable-background-networking",
    ],
  });
  const b = ctx.browser();
  await ctx.route("**/*", (r) =>
    ["127.0.0.1", "pencil.test"].includes(new URL(r.request().url()).hostname)
      ? r.continue()
      : r.abort(),
  );
  const p = ctx.pages()[0],
    cdp = await ctx.newCDPSession(p),
    wait = (ms) => p.waitForTimeout(ms),
    click = (x, y) => p.mouse.click(x, y),
    shot = async () => {
      await wait(500);
      await p.screenshot({ path: "shot.png" });
    },
    cmd = (command, params = {}) =>
      p.evaluate(
        ([command, params]) =>
          window.figcraft.request("engine.execute", { command, params }),
        [command, params],
      );
  p.on("pageerror", (e) => console.log(e.message.slice(0, 130)));
  p.on("download", (d) => console.log("download", d.suggestedFilename()));
  fs.mkdirSync("downloads", { recursive: true });
  await cdp.send("Browser.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: process.cwd() + "/downloads",
    browserContextId: (await cdp.send("Target.getTargetInfo")).targetInfo
      .browserContextId,
    eventsEnabled: true,
  });
  const [app, ext] = process.argv.slice(2),
    fc = app === "FigCraft",
    dir = app + "-" + ext;
  fs.mkdirSync(dir, { recursive: true });
  try {
    if (fc) {
      await p.goto("http://127.0.0.1:49382/?control");
      await p.waitForFunction(() => window.figcraft?.request);
      await wait(600);
      await cmd("file.new");
      await cmd("file.import", {
        name: "0000Storefront27.svg",
        data: source,
        x: 0,
        y: 0,
      });
      await wait(900);
      await p.screenshot({ path: "before.png" });
      await p.mouse.move(1300, 795);
      await p.mouse.wheel(0, 2450);
      await wait(700);
      await click(1381, 850);
      await wait(300);
      await p.mouse.wheel(0, 1450);
      await wait(550);
      if (ext !== "png") {
        await click(1329, 786);
        await wait(300);
        await click(1311, { svg: 656, pdf: 688, jpg: 624 }[ext]);
        await wait(350);
      }
      if (ext === "svg") {
        await click(1354, 786);
        await wait(300);
        await click(1166, 848);
        await wait(300);
        await p.screenshot({ path: dir + "/setting.png" });
        await click(1234, 750);
      }
    } else {
      await p.goto("http://pencil.test:49383/");
      await p
        .getByText("Start designing", { exact: true })
        .click({ timeout: 6000 });
      await p
        .getByText("Dismiss", { exact: true })
        .first()
        .click({ timeout: 3000 });
      await p.getByText("Design", { exact: true }).first().click();
      await wait(1400);
      await p.evaluate((s) => {
        let dt = new DataTransfer();
        dt.items.add(
          new File(
            [Uint8Array.from(atob(s), (c) => c.charCodeAt(0))],
            "0000Storefront27.svg",
            {
              type: "image/svg+xml",
            },
          ),
        );
        for (let type of ["dragenter", "dragover", "drop"])
          document.elementFromPoint(700, 460).dispatchEvent(
            new DragEvent(type, {
              bubbles: true,
              cancelable: true,
              dataTransfer: dt,
              clientX: 700,
              clientY: 460,
            }),
          );
      }, source);
      await wait(1000);
      await p.keyboard.press("Shift+1");
      await shot();
      await p.mouse.move(1270, 800);
      await p.mouse.wheel(0, 3500);
      await wait(500);
      await click(1376, 905);
      await wait(300);
      await p.mouse.wheel(0, 3500);
      await wait(500);
      if (ext !== "png") {
        await click(1343, 844);
        await p
          .getByRole("option", { name: ext.toUpperCase(), exact: true })
          .click({ timeout: 2000 });
      }
    }
    await wait(500);
    await p.screenshot({ path: dir + "/editor.png" });
    const x = 1278,
      y = fc ? (ext === "pdf" ? 876 : 850) : 878;
    await p.mouse.move(x, y);
    await wait(250);
    let rows = [];
    for (let i = 0; i < 8; i++) {
      if (fs.readdirSync("downloads").length) throw Error("nonempty");
      let start, end, name;
      const done = new Promise((resolve, reject) => {
        const watcher = fs.watch("downloads", () => {
          const file = fs
            .readdirSync("downloads")
            .find((f) =>
              /^0000Storefront27(?:@1x)?\.(png|svg|pdf|jpe?g)$/.test(f),
            );
          if (file) {
            end = performance.now();
            name = file;
            watcher.close();
            clearTimeout(timer);
            resolve();
          }
        });
        const timer = setTimeout(() => {
          watcher.close();
          reject(Error("no final file"));
        }, 4000);
      });
      start = performance.now();
      await Promise.all([p.mouse.click(x, y), done]);
      if (
        name.replace("@1x", "").replace(/jpeg$/, "jpg") !==
        "0000Storefront27." + ext
      )
        throw Error(name);
      const file = "run-" + i + "." + ext;
      fs.renameSync("downloads/" + name, dir + "/" + file);
      rows.push({
        file,
        ms: end - start,
        bytes: fs.statSync(dir + "/" + file).size,
        utc: new Date().toISOString(),
      });
      console.log(rows.at(-1).ms);
      fs.writeFileSync(
        dir + "/raw.json",
        JSON.stringify({ app, ext, browser: b.version(), rows }, null, 2),
      );
      await wait(550);
    }
  } finally {
    await ctx.close();
  }
})();
