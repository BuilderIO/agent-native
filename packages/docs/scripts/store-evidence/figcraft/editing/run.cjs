// Ember24 FigCraft trials: auto layout + component overrides handoff, isolated guest build.
// Usage: node run.cjs <distDir> <fieldwork.figcraft> <slots.fig|-> <outDir>
const { chromium } = require("playwright-core");
const fs = require("fs"),
  path = require("path"),
  crypto = require("crypto");
const [dist, fieldworkPath, slotsPath, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const wasm = fs.readdirSync(dist).find((f) => f.endsWith("_bg.wasm"));
const prov = {
  date: new Date().toISOString(),
  dist,
  wasmFile: wasm,
  wasmSha256: wasm ? sha(fs.readFileSync(path.join(dist, wasm))) : null,
  indexSha256: sha(fs.readFileSync(path.join(dist, "index.html"))),
  fieldworkSha256: sha(fs.readFileSync(fieldworkPath)),
  slotsSha256: slotsPath !== "-" ? sha(fs.readFileSync(slotsPath)) : null,
};
const checks = [];
const note = (trial, check, pass, detail) => {
  checks.push({
    trial,
    check,
    pass: !!pass,
    detail: String(detail).slice(0, 600),
  });
  console.error(
    trial,
    "|",
    check,
    "|",
    pass ? "PASS" : "FAIL",
    "|",
    String(detail).slice(0, 180),
  );
};
// In-page helper header prepended to every trial body (evaluated in the page).
const HDR = `
const cmd = async (command, params = {}) => {
  try { return { ok: true, result: await window.figcraft.request("engine.execute", { command, params }) }; }
  catch (e) { return { ok: false, error: String(e).slice(0, 400) }; }
};
const get = async (id, fields) => (await cmd("node.get", fields ? { id, fields } : { id })).result;
const hex = (node) => {
  const f = node?.fills?.find((x) => x.visible !== false && x.color);
  if (!f) return null;
  const c = f.color;
  if (typeof c === "string") return c.toLowerCase();
  const h = (v) => Math.round(v > 1 ? v : v * 255).toString(16).padStart(2, "0");
  return ("#" + h(c.r) + h(c.g) + h(c.b)).toLowerCase();
};
const kids = async (id) => (await get(id))?.children || [];
const byName = (list, name) => list.find((c) => c.name === name);
const T = (n) => String(n?.type || "").toLowerCase();
`;
async function withPage(browser, body, arg) {
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1360, height: 900 },
  });
  p.on("pageerror", (e) =>
    console.error("[pageerror]", e.message.slice(0, 160)),
  );
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== "https://fixture.invalid") return r.abort();
    const f = path.join(dist, u.pathname);
    return fs.existsSync(f) && fs.statSync(f).isFile()
      ? r.fulfill({ path: f })
      : r.abort();
  });
  await p.goto("https://fixture.invalid/index.html?control");
  await p.waitForFunction(() => window.figcraft?.request !== undefined, null, {
    timeout: 25000,
  });
  try {
    return await p.evaluate(
      `(async () => { const arg = ${JSON.stringify(arg ?? null)}; ${HDR} ${body} })()`,
    );
  } finally {
    await p.close();
  }
}
const saveBytes = (name, b64) => {
  const buf = Buffer.from(b64, "base64");
  fs.writeFileSync(path.join(outDir, name), buf);
  return buf.length;
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  prov.browser = browser.version();
  const R = {};
  try {
    // ===== Trial A1: build auto-layout row, resize child, observe reflow, save =====
    const a1 = await withPage(
      browser,
      `
      const out = {};
      await cmd("file.new", { name: "TrialA" });
      const frame = (await cmd("node.create", { type: "frame", x: 0, y: 0, width: 300, height: 160, name: "Row" })).result;
      const a = (await cmd("node.create", { type: "rectangle", x: 0, y: 0, width: 60, height: 40, parent: frame.id, name: "A", props: { fill: "#3366FF" } })).result;
      const b = (await cmd("node.create", { type: "rectangle", x: 72, y: 0, width: 60, height: 40, parent: frame.id, name: "B", props: { fill: "#FFAA00" } })).result;
      out.ids = { frame: frame.id, a: a.id, b: b.id };
      out.layoutSet = await cmd("node.set", { ids: [frame.id], props: { layout: "horizontal", gap: 12, padding: 16, sizingH: "hug", sizingV: "hug" } });
      const snap = async () => {
        const f = await get(frame.id);
        return { raw: f, children: (f.children || []).map((c) => ({ id: c.id, name: c.name, x: c.x, y: c.y, width: c.width, height: c.height })) };
      };
      out.before = await snap();
      out.resizeA = await cmd("node.set", { ids: [a.id], props: { width: 100 } });
      out.afterResize = await snap();
      const saved = await cmd("file.saveAs", { data: true });
      out.savedOk = saved.ok; out.savedError = saved.error || null; out.savedName = saved.result?.name || null;
      return { out, data: saved.result?.data || null };
    `,
    );
    R.A1 = a1.out;
    const aBefore = a1.out.before,
      aAfter = a1.out.afterResize;
    const kidA = (s, n) => s.children.find((c) => c.name === n);
    note(
      "A-autolayout",
      "hug frame width = padding16*2 + 60 + gap12 + 60 = 164 before resize (observed " +
        aBefore.raw.width +
        ")",
      Math.abs(aBefore.raw.width - 164) < 1.5,
      JSON.stringify(aBefore.raw.layout ?? aBefore.raw).slice(0, 200),
    );
    note(
      "A-autolayout",
      "B starts at x=16+60+12=88 before resize (observed " +
        kidA(aBefore, "B")?.x +
        ")",
      Math.abs(kidA(aBefore, "B")?.x - 88) < 1.5,
      JSON.stringify(kidA(aBefore, "B")),
    );
    note(
      "A-autolayout",
      "after A width 60->100, B x shifts +40 to 128 (observed " +
        kidA(aAfter, "B")?.x +
        ")",
      Math.abs(kidA(aAfter, "B")?.x - 128) < 1.5,
      JSON.stringify(kidA(aAfter, "B")),
    );
    note(
      "A-autolayout",
      "hug frame width grows to 204 after resize (observed " +
        aAfter.raw.width +
        ")",
      Math.abs(aAfter.raw.width - 204) < 1.5,
      "frame width " + aAfter.raw.width,
    );
    if (!a1.data)
      note(
        "A-autolayout",
        "file.saveAs {data:true} returned bytes",
        false,
        a1.out.savedError || "no data",
      );
    else {
      const bytes = saveBytes("trialA.figcraft", a1.data);
      note(
        "A-autolayout",
        "file.saveAs {data:true} returned bytes",
        true,
        a1.out.savedName + " " + bytes + " bytes",
      );
      // ===== Trial A2: reopen saved file in a fresh page, layout must still be live =====
      const a2 = await withPage(
        browser,
        `
        const out = {};
        out.open = await cmd("file.open", { name: "trialA.figcraft", data: arg.data });
        const ids = arg.ids;
        const snap = async () => {
          const f = await get(ids.frame);
          return { name: f?.name, width: f?.width, height: f?.height, layout: f?.layout,
                   children: (f?.children || []).map((c) => ({ id: c.id, name: c.name, x: c.x, y: c.y, width: c.width })) };
        };
        out.before = await snap();
        out.resizeA = await cmd("node.set", { ids: [ids.a], props: { width: 130 } });
        out.afterResize = await snap();
        return out;
      `,
        { data: a1.data, ids: a1.out.ids },
      );
      R.A2 = a2;
      const bA2 = a2.before,
        aA2 = a2.afterResize;
      const kid2 = (s, n) => s.children.find((c) => c.name === n);
      note(
        "A-autolayout-handoff",
        "reopened .figcraft keeps frame name/size (observed " +
          bA2.name +
          " " +
          bA2.width +
          "x" +
          bA2.height +
          ")",
        bA2.name === "Row" && Math.abs(bA2.width - 204) < 1.5,
        JSON.stringify(bA2.layout).slice(0, 200),
      );
      note(
        "A-autolayout-handoff",
        "reopened layout still live: A 100->130 moves B to x=158 (observed " +
          kid2(aA2, "B")?.x +
          ")",
        Math.abs(kid2(aA2, "B")?.x - 158) < 1.5,
        JSON.stringify(kid2(aA2, "B")),
      );
    }
    // ===== Trial B1: button component, two instances, overrides, main-edit propagation =====
    const b1 = await withPage(
      browser,
      `
      const out = {};
      await cmd("file.new", { name: "TrialB" });
      const card = (await cmd("node.create", { type: "frame", x: 0, y: 0, width: 200, height: 80, name: "Button", props: { fill: "#3366FF" } })).result;
      const bg = (await cmd("node.create", { type: "rectangle", x: 0, y: 0, width: 200, height: 80, parent: card.id, name: "BG", props: { fill: "#3366FF" } })).result;
      const label = (await cmd("node.create", { type: "text", x: 16, y: 28, width: 168, height: 24, parent: card.id, name: "Label", characters: "Save", props: { fontSize: 16, fill: "#FFFFFF" } })).result;
      out.mainIds = { card: card.id, bg: bg.id, label: label.id };
      out.compCreate = await cmd("component.create", { ids: [card.id] });
      const compId = out.compCreate.result?.id ?? out.compCreate.result?.component ?? card.id;
      out.compId = compId;
      const i1 = (await cmd("instance.create", { component: compId, x: 260, y: 0 })).result;
      const i2 = (await cmd("instance.create", { component: compId, x: 260, y: 120 })).result;
      out.instIds = { i1: i1.id, i2: i2.id };
      const parts = async (instId) => {
        const n = await get(instId);
        const ch = n.children || [];
        return { raw: n, bg: ch.find((c) => T(c) === "rectangle"), label: ch.find((c) => T(c) === "text") };
      };
      const p1 = await parts(i1.id);
      out.parts1 = { bgId: p1.bg?.id, labelId: p1.label?.id, labelChars: p1.label?.characters, bgHex: hex(p1.bg) };
      out.ovText = await cmd("node.set", { ids: [p1.label.id], props: { characters: "Cancel" } });
      out.ovFill = await cmd("node.set", { ids: [p1.bg.id], props: { fill: "#FF0000" } });
      // main edit: BG fill blue -> green; overridden instance must keep red, plain instance must follow
      out.mainEdit = await cmd("node.set", { ids: [bg.id], props: { fill: "#00AA00" } });
      const read = async (instId) => { const p = await parts(instId); return { chars: p.label?.characters, bg: hex(p.bg), overrides: (await get(instId))?.overrides ?? p.raw?.overrides ?? null }; };
      out.mainNow = await read(card.id).catch(() => null);
      out.i1Now = await read(i1.id);
      out.i2Now = await read(i2.id);
      out.mainNode = await get(card.id);
      out.compList = await cmd("component.list", {});
      out.inspectI1 = await cmd("inspect.properties", { id: i1.id });
      const saved = await cmd("file.saveAs", { data: true });
      out.savedOk = saved.ok; out.savedError = saved.error || null; out.savedName = saved.result?.name || null;
      return { out, data: saved.result?.data || null, parts1: out.parts1 };
    `,
    );
    R.B1 = b1.out;
    const B = b1.out;
    note(
      "B-components",
      "component.create succeeded",
      B.compCreate.ok === true,
      JSON.stringify(B.compCreate).slice(0, 200),
    );
    note(
      "B-components",
      "instance1 text override Cancel (observed " + B.i1Now?.chars + ")",
      B.i1Now?.chars === "Cancel",
      JSON.stringify(B.i1Now).slice(0, 200),
    );
    note(
      "B-components",
      "instance1 fill override red kept after main edit (observed " +
        B.i1Now?.bg +
        ")",
      B.i1Now?.bg === "#ff0000",
      JSON.stringify(B.i1Now).slice(0, 200),
    );
    note(
      "B-components",
      "instance2 follows main edit to green (observed " +
        B.i2Now?.bg +
        ", text " +
        B.i2Now?.chars +
        ")",
      B.i2Now?.bg === "#00aa00" && B.i2Now?.chars === "Save",
      JSON.stringify(B.i2Now).slice(0, 200),
    );
    note(
      "B-inspection",
      "inspect.properties on instance returns sections",
      Array.isArray(B.inspectI1?.result?.sections),
      JSON.stringify(B.inspectI1?.result?.sections?.map((s) => s.title)).slice(
        0,
        200,
      ),
    );
    if (!b1.data)
      note(
        "B-components-handoff",
        "file.saveAs {data:true} returned bytes",
        false,
        B.savedError || "no data",
      );
    else {
      const bytesB = saveBytes("trialB.figcraft", b1.data);
      note(
        "B-components-handoff",
        "saved trialB.figcraft",
        true,
        B.savedName + " " + bytesB + " bytes",
      );
      // ===== Trial B2: reopen .figcraft fresh; overrides survive; reset one override =====
      const b2 = await withPage(
        browser,
        `
        const out = {};
        const ids = arg.ids;
        out.open = await cmd("file.open", { name: "trialB.figcraft", data: arg.data });
        const parts = async (instId) => {
          const n = await get(instId);
          const ch = n.children || [];
          return { raw: n, bg: ch.find((c) => T(c) === "rectangle"), label: ch.find((c) => T(c) === "text") };
        };
        const read = async (instId) => { const p = await parts(instId); return { chars: p.label?.characters, bg: hex(p.bg), labelId: p.label?.id, bgId: p.bg?.id, type: p.raw?.type, main: p.raw?.mainComponentName ?? p.raw?.component ?? null }; };
        out.i1 = await read(ids.i1);
        out.i2 = await read(ids.i2);
        out.resetText = await cmd("component.resetOverride", { id: out.i1.labelId, group: "characters" });
        out.i1AfterReset = await read(ids.i1);
        out.resetAll = await cmd("component.resetInstance", { ids: [ids.i1] });
        out.i1AfterResetAll = await read(ids.i1);
        return out;
      `,
        { data: b1.data, ids: B.instIds },
      );
      R.B2 = b2;
      note(
        "B-components-handoff",
        "reopened instance1 still Cancel/red (observed " +
          b2.i1?.chars +
          "/" +
          b2.i1?.bg +
          ")",
        b2.i1?.chars === "Cancel" && b2.i1?.bg === "#ff0000",
        JSON.stringify(b2.i1).slice(0, 200),
      );
      note(
        "B-components-handoff",
        "reopened instance2 still Save/green (observed " +
          b2.i2?.chars +
          "/" +
          b2.i2?.bg +
          ")",
        b2.i2?.chars === "Save" && b2.i2?.bg === "#00aa00",
        JSON.stringify(b2.i2).slice(0, 200),
      );
      note(
        "B-components",
        "resetOverride characters restores Save (observed " +
          b2.i1AfterReset?.chars +
          ", ok=" +
          b2.resetText?.ok +
          ")",
        b2.i1AfterReset?.chars === "Save",
        JSON.stringify(b2.resetText).slice(0, 200),
      );
      note(
        "B-components",
        "resetInstance restores fill to green (observed " +
          b2.i1AfterResetAll?.bg +
          ", ok=" +
          b2.resetAll?.ok +
          ")",
        b2.i1AfterResetAll?.bg === "#00aa00",
        JSON.stringify(b2.resetAll).slice(0, 200),
      );
      // ===== Trial B3: .fig export from reopened doc, reimport fresh; SVG text options =====
      const b3 = await withPage(
        browser,
        `
        const out = {};
        out.open = await cmd("file.open", { name: "trialB.figcraft", data: arg.data });
        const fig = await cmd("file.export", { format: "fig" });
        out.figOk = fig.ok; out.figError = fig.error || null;
        out.figKeys = fig.result && typeof fig.result === "object" ? Object.keys(fig.result) : null;
        out.figWarnings = fig.result?.warnings ?? null;
        const svgDefault = await cmd("file.export", { ids: [arg.ids.i1], format: "svg" });
        const svgText = await cmd("file.export", { ids: [arg.ids.i1], format: "svg", svgOutlineText: false });
        const dec = (r) => { try { return atob(r.result?.data || ""); } catch (e) { return ""; } };
        const svgD = dec(svgDefault), svgT = dec(svgText);
        out.svgDefault = { ok: svgDefault.ok, error: svgDefault.error || null, bytes: svgD.length,
          textTags: (svgD.match(/<text[ >]/g) || []).length, pathTags: (svgD.match(/<path[ >]/g) || []).length, hasCancel: svgD.includes("Cancel") };
        out.svgText = { ok: svgText.ok, error: svgText.error || null, bytes: svgT.length,
          textTags: (svgT.match(/<text[ >]/g) || []).length, pathTags: (svgT.match(/<path[ >]/g) || []).length, hasCancel: svgT.includes("Cancel") };
        return { out, figData: fig.result?.data || null, svgDefaultText: svgD.slice(0, 4000), svgTextText: svgT.slice(0, 4000) };
      `,
        { data: b1.data, ids: B.instIds },
      );
      R.B3 = b3.out;
      if (b3.svgDefaultText)
        fs.writeFileSync(
          path.join(outDir, "trialB-instance1-default.svg"),
          b3.svgDefaultText,
        );
      if (b3.svgTextText)
        fs.writeFileSync(
          path.join(outDir, "trialB-instance1-outlineTextFalse.svg"),
          b3.svgTextText,
        );
      note(
        "B-svg",
        "default SVG export of instance (observed textTags=" +
          b3.out.svgDefault?.textTags +
          " pathTags=" +
          b3.out.svgDefault?.pathTags +
          ")",
        b3.out.svgDefault?.ok === true,
        JSON.stringify(b3.out.svgDefault).slice(0, 200),
      );
      note(
        "B-svg",
        "SVG with svgOutlineText:false keeps <text> (observed textTags=" +
          b3.out.svgText?.textTags +
          ")",
        b3.out.svgText?.textTags > 0,
        JSON.stringify(b3.out.svgText).slice(0, 200),
      );
      if (!b3.figData)
        note(
          "B-fig-handoff",
          ".fig export returned data",
          false,
          (b3.out.figError || "") +
            " warnings=" +
            JSON.stringify(b3.out.figWarnings).slice(0, 150),
        );
      else {
        const figBytes = saveBytes("trialB.fig", b3.figData);
        note(
          "B-fig-handoff",
          ".fig export returned data (" +
            figBytes +
            " bytes, warnings=" +
            JSON.stringify(b3.out.figWarnings).slice(0, 120) +
            ")",
          true,
          "keys=" + JSON.stringify(b3.out.figKeys),
        );
        const b4 = await withPage(
          browser,
          `
          const out = {};
          out.open = await cmd("file.open", { name: "trialB.fig", data: arg.data });
          out.compList = await cmd("component.list", {});
          // Discover instances by walking document.inspect (ids need not survive .fig export).
          let instances = [];
          try {
            const doc = await window.figcraft.request("document.inspect", { depth: 4 });
            const walk = (n) => { if (!n || typeof n !== "object") return; if (T(n) === "instance") instances.push(n); (n.children || []).forEach(walk); };
            walk(doc);
            if (!instances.length && doc.pages) doc.pages.forEach(walk);
          } catch (e) { out.inspectError = String(e).slice(0, 200); }
          out.instanceCount = instances.length;
          const readNode = (n) => {
            const ch = n.children || [];
            const bg = ch.find((c) => T(c) === "rectangle");
            const label = ch.find((c) => T(c) === "text");
            return { id: n.id, name: n.name, type: n.type, chars: label?.characters, bg: hex(bg), labelId: label?.id };
          };
          const reads = instances.map(readNode);
          out.i1 = reads.find((r) => r.chars === "Cancel") || reads[0] || null;
          out.i2 = reads.find((r) => r.chars === "Save") || reads[1] || null;
          out.allReads = reads;
          if (out.i1?.labelId) {
            out.editText = await cmd("node.set", { ids: [out.i1.labelId], props: { characters: "EditedInFig" } });
            const n = await get(out.i1.id);
            const label = (n.children || []).find((c) => T(c) === "text");
            out.i1Edited = { chars: label?.characters };
          }
          return out;
        `,
          { data: b3.figData },
        );
        R.B4 = b4;
        note(
          "B-fig-handoff",
          ".fig reimport: instance1 text still editable Cancel (observed " +
            b4.i1?.chars +
            ", type=" +
            b4.i1?.type +
            ")",
          b4.i1?.chars === "Cancel",
          JSON.stringify(b4.i1).slice(0, 200),
        );
        note(
          "B-fig-handoff",
          ".fig reimport: instance1 fill override red survives (observed " +
            b4.i1?.bg +
            ")",
          b4.i1?.bg === "#ff0000",
          JSON.stringify(b4.i1).slice(0, 200),
        );
        note(
          "B-fig-handoff",
          ".fig reimport: instance2 Save/green (observed " +
            b4.i2?.chars +
            "/" +
            b4.i2?.bg +
            ")",
          b4.i2?.chars === "Save" && b4.i2?.bg === "#00aa00",
          JSON.stringify(b4.i2).slice(0, 200),
        );
        note(
          "B-fig-handoff",
          ".fig reimport: text remains editable after import (observed " +
            b4.i1Edited?.chars +
            ", ok=" +
            b4.editText?.ok +
            ")",
          b4.i1Edited?.chars === "EditedInFig",
          JSON.stringify(b4.editText).slice(0, 200),
        );
      }
    }
    // ===== Trial C: libraries in browser build (documented: no file system there) =====
    const c1 = await withPage(
      browser,
      `
      const out = {};
      await cmd("file.new", { name: "TrialC" });
      out.libList = await cmd("library.list", {});
      out.libAdd = await cmd("library.add", { path: "trialB.figcraft" });
      out.libPublish = await cmd("library.publish", {});
      return out;
    `,
    );
    R.C = c1;
    note(
      "C-libraries",
      "library.list in browser build (observed ok=" + c1.libList?.ok + ")",
      c1.libList?.ok === true,
      JSON.stringify(c1.libList).slice(0, 250),
    );
    note(
      "C-libraries",
      "library.add local file refused in browser build (observed ok=" +
        c1.libAdd?.ok +
        ")",
      c1.libAdd?.ok === false,
      JSON.stringify(c1.libAdd).slice(0, 300),
    );
    note(
      "C-libraries",
      "library.publish refused in browser build (observed ok=" +
        c1.libPublish?.ok +
        ")",
      c1.libPublish?.ok === false,
      JSON.stringify(c1.libPublish).slice(0, 300),
    );
    // ===== Trial E: approved public sample fieldwork.figcraft - text editable after open =====
    const fieldworkB64 = fs.readFileSync(fieldworkPath).toString("base64");
    const e1 = await withPage(
      browser,
      `
      const out = {};
      out.open = await cmd("file.open", { name: "fieldwork.figcraft", data: arg.data });
      const t = await get(8);
      out.text8 = { id: t?.id, type: t?.type, name: t?.name, characters: t?.characters };
      out.edit = await cmd("node.set", { ids: [8], props: { characters: "Origins Probe" } });
      out.text8After = (await get(8))?.characters;
      const f2 = await get(2);
      out.frame2 = { name: f2?.name, type: f2?.type, width: f2?.width, layout: f2?.layout ?? null, childCount: f2?.children?.length };
      return out;
    `,
      { data: fieldworkB64 },
    );
    R.E = e1;
    note(
      "E-fieldwork-sample",
      "sample text node 8 opens as editable text Origins (observed " +
        e1.text8?.characters +
        "/" +
        e1.text8?.type +
        ")",
      e1.text8?.characters === "Origins" &&
        String(e1.text8?.type || "").toLowerCase() === "text",
      JSON.stringify(e1.text8),
    );
    note(
      "E-fieldwork-sample",
      "sample text edits in place (observed " + e1.text8After + ")",
      e1.text8After === "Origins Probe",
      JSON.stringify(e1.edit).slice(0, 200),
    );
    // ===== Trial D: public slots.fig import (pinned upstream fixture) =====
    if (slotsPath !== "-") {
      const slotsB64 = fs.readFileSync(slotsPath).toString("base64");
      const d1 = await withPage(
        browser,
        `
        const out = {};
        out.open = await cmd("file.open", { name: "slots.fig", data: arg.data });
        out.compList = await cmd("component.list", {});
        let instances = [], components = [];
        try {
          const doc = await window.figcraft.request("document.inspect", { depth: 5, allPages: true });
          const walk = (n) => { if (!n || typeof n !== "object") return;
            if (T(n) === "instance") instances.push({ id: n.id, name: n.name });
            if (T(n) === "component") components.push({ id: n.id, name: n.name });
            (n.children || []).forEach(walk); };
          walk(doc);
          if (doc.pages) doc.pages.forEach(walk);
        } catch (e) { out.inspectError = String(e).slice(0, 200); }
        out.instanceCount = instances.length; out.componentCount = components.length;
        out.instancesHead = instances.slice(0, 5);
        return out;
      `,
        { data: slotsB64 },
      );
      R.D = d1;
      note(
        "D-slots-import",
        "slots.fig opens (observed ok=" +
          d1.open?.ok +
          " warnings=" +
          JSON.stringify(d1.open?.result?.warnings ?? d1.open?.error).slice(
            0,
            160,
          ) +
          ")",
        d1.open?.ok === true,
        JSON.stringify(d1.open?.result?.summary ?? d1.open?.result).slice(
          0,
          250,
        ),
      );
      note(
        "D-slots-import",
        "slots.fig instances/components visible after import (components=" +
          d1.componentCount +
          " instances=" +
          d1.instanceCount +
          ")",
        d1.componentCount > 0,
        JSON.stringify(d1.instancesHead).slice(0, 200),
      );
    }
  } catch (e) {
    note(
      "harness",
      "fatal error",
      false,
      String((e && e.stack) || e).slice(0, 600),
    );
  } finally {
    await browser.close();
  }
  const report = { prov, checks, raw: R };
  fs.writeFileSync(
    path.join(outDir, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify({ prov, checks }, null, 2));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
