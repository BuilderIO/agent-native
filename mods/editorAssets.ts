// Shared by the release job and the Desktop source builder. Read only regular
// assets within the checkout. Local mod workspaces may contain ignored files.
import { hash } from "node:crypto";
import * as fs from "node:fs/promises";
import { join, relative, resolve } from "node:path";

async function file(root: string, name: string) {
  const path = resolve(root, name);
  const actual = await fs.realpath(path);
  if (relative(await fs.realpath(root), actual) !== name)
    throw new Error(`Unexpected editor asset path: ${name}`);
  const info = await fs.lstat(path);
  if (!info.isFile() || !info.size)
    throw new Error(`Missing editor asset: ${name}`);
  return fs.readFile(path);
}

export async function finishEditorAssets(
  app: string,
  workspace: string,
  out: string,
  fonts: string,
  i18n: string,
) {
  await fs.mkdir(out, { recursive: true });
  if (!(await fs.lstat(out)).isDirectory())
    throw new Error("Expected an editor output directory");
  const write = async (name: string, bytes: string | Buffer) => {
    const target = join(out, name);
    let dir = out;
    for (const part of name.split("/").slice(0, -1)) {
      dir = join(dir, part);
      await fs.mkdir(dir, { recursive: true });
      if (!(await fs.lstat(dir)).isDirectory())
        throw new Error(`Unexpected editor output path: ${name}`);
    }
    await fs.rm(target, { force: true });
    await fs.writeFile(target, bytes, { flag: "wx" });
  };
  const copy = async (root: string, name: string, to = name) =>
    write(to, await file(root, name));
  async function notices(root: string, prefix: string) {
    const licenses = (await fs.readdir(root)).filter((name) =>
      name.startsWith("LICENSE-"),
    );
    if (!licenses.length) throw new Error("Missing license notices");
    for (const name of licenses) await copy(root, name, prefix + name);
  }

  const names = await fs.readdir(workspace);
  await copy(workspace, "NOTICE");
  await notices(workspace, "");
  if (app === "designcraft") await copy(workspace, "ASSETS.md");
  const attribution =
    app === "designcraft"
      ? "ASSETS.md"
      : names.includes("ATTRIBUTION.md")
        ? "ATTRIBUTION.md"
        : "assets/ATTRIBUTION.md";
  await copy(workspace, attribution, "ATTRIBUTION.md");
  if (names.includes("licenses")) {
    for (const entry of await fs.readdir(join(workspace, "licenses"), {
      recursive: true,
      withFileTypes: true,
    })) {
      if (entry.isFile()) {
        if (
          // CADCraft keeps JPEG encoder provenance beside its license texts.
          (entry.name !== "SOURCE.json" &&
            !/(?:licen[cs]e|notice|copyright|ofl|attribution|\.(?:txt|md)$)/i.test(
              entry.name,
            )) ||
          /\.(js|html?|wasm|svg|mjs|css)$/i.test(entry.name)
        )
          throw new Error("Unexpected file in license notices");
        const name = relative(workspace, join(entry.parentPath, entry.name));
        await copy(workspace, name);
      }
    }
  }
  if (
    [
      "gridcraft",
      "deckcraft",
      "wordcraft",
      "pdfcraft",
      "texturecraft",
      "lightcraft",
      "designcraft",
      "cadcraft",
    ].includes(app)
  )
    await copy(workspace, "docs/brand/LICENSE-brand.txt", "LICENSE-brand.txt");

  if (fonts) {
    await notices(fonts, "font-notices/");
    await copy(fonts, "ATTRIBUTION.md", "font-notices/ATTRIBUTION.md");
    for (const name of await fs.readdir(join(fonts, "fonts"), {
      recursive: true,
    })) {
      if (name.endsWith(".txt"))
        await copy(fonts, "fonts/" + name, "font-notices/fonts/" + name);
    }
  } else if (app === "notecraft") {
    const dir = join(workspace, "assets/fonts");
    await copy(
      workspace,
      "assets/fonts/OFL-NotoSansCJKsc.txt",
      "OFL-NotoSansCJKsc.txt",
    );
    for (const name of await fs.readdir(dir)) {
      if (/^OFL-.*\.txt$|^LICENSE-/.test(name))
        await copy(workspace, "assets/fonts/" + name, "font-notices/" + name);
    }
    await file(out, "licenses/PDF-RENDERING-NOTICES.txt");
  }
  if (i18n) {
    const pin = (await file(workspace, "craft-i18n.rev")).toString().trim();
    if (pin !== (await file(i18n, ".git/HEAD")).toString().trim())
      throw new Error("Mismatched editor translations");
    const locales = await fs.readdir(join(i18n, "locales"));
    const catalogs = await Promise.all(
      locales.map(async (locale) => {
        const name = join("locales", locale, app + ".tsv");
        if (!(await fs.stat(join(i18n, name)).catch(() => undefined))) return 0;
        await file(i18n, name);
        return 1;
      }),
    );
    if (!catalogs.includes(1)) throw new Error("Missing editor translations");
    await notices(i18n, "i18n-notices/");
    await copy(i18n, "ATTRIBUTION.md", "i18n-notices/ATTRIBUTION.md");
  }

  if (app === "photocraft") {
    const font = "fonts/biz-ud-pgothic/BIZUDPGothic-Regular.ttf";
    for (const [name, digest] of [
      [
        font,
        "258d7156c165f2ff774b6efee637c22c3b950de0d8a10e501137061bc8085d01",
      ],
      [
        "fonts/biz-ud-pgothic/OFL.txt",
        "e753d7155d53c747d037a445e584c8ecfca6dd79846db610417e282a736b28bc",
      ],
    ] as const) {
      const bytes = await file(fonts, name);
      if (hash("sha256", bytes) !== digest)
        throw new Error(`Unexpected PhotoCraft font asset: ${name}`);
      await write(name, bytes);
    }
    // Web PhotoCraft defaults to Hans for shared Han characters such as 東京.
    const rows = (await file(fonts, "fonts/manifest.txt"))
      .toString()
      .split("\n");
    const row = rows.find((line) => line.includes(` | ${font} | `));
    if (!row?.includes(" | Jpan,Latn | "))
      throw new Error("Missing PhotoCraft fallback font");
    await write(
      "fonts/manifest.txt",
      row.replace(" | Jpan,Latn | ", " | Jpan,Hans,Latn | ") + "\n",
    );
  }
}
