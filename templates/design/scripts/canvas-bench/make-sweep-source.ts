import { createHash } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { deflateSync } from "node:zlib";

const BASELINE = {
  screens: 10,
  dom: 100,
  height: 1000,
  imageMp: 0,
  imagesPerScreen: 1,
  loops: 0,
  width: 1440,
  gap: 240,
};

const { values } = parseArgs({
  options: {
    screens: { type: "string" },
    dom: { type: "string" },
    height: { type: "string" },
    "image-mp": { type: "string" },
    "images-per-screen": { type: "string" },
    loops: { type: "string" },
    style: { type: "string" },
    "unique-images": { type: "boolean", default: false },
    "text-kb": { type: "string" },
    "text-screens": { type: "string" },
    out: { type: "string" },
    title: { type: "string" },
  },
});

function positive(
  name: string,
  raw: string | undefined,
  fallback: number,
  min: number,
): number {
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min) {
    throw new Error(`--${name} must be a number >= ${min}, got ${raw}`);
  }
  return value;
}

const screens = Math.floor(
  positive("screens", values.screens, BASELINE.screens, 1),
);
const dom = Math.floor(positive("dom", values.dom, BASELINE.dom, 1));
const height = Math.floor(
  positive("height", values.height, BASELINE.height, 100),
);
const imageMp = positive("image-mp", values["image-mp"], BASELINE.imageMp, 0);
const imagesPerScreen = Math.floor(
  positive(
    "images-per-screen",
    values["images-per-screen"],
    BASELINE.imagesPerScreen,
    1,
  ),
);
const loops = Math.floor(positive("loops", values.loops, BASELINE.loops, 0));
const textKb = positive("text-kb", values["text-kb"], 0, 0);
const textScreens = Math.min(
  screens,
  Math.floor(positive("text-screens", values["text-screens"], screens, 1)),
);
const STYLES = {
  none: "",
  shadow: `
  .c { box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35); } /* guard:allow-raw-color — synthetic bench page */`,
  blur: `
  .c { filter: blur(4px); }`,
  gradient: `
  .s { background: radial-gradient(circle at 20% 20%, #ffd5a8, #a8c8ff 70%); } /* guard:allow-raw-color — synthetic bench page */
  .c { background: linear-gradient(135deg, #ff9a9e, #fad0c4 45%, #a1c4fd); } /* guard:allow-raw-color — synthetic bench page */`,
  radius: `
  .s { border: 2px solid #999; border-radius: 16px; } /* guard:allow-raw-color — synthetic bench page */
  .c { border: 2px solid #999; border-radius: 12px; } /* guard:allow-raw-color — synthetic bench page */`,
  all: `
  .s { background: radial-gradient(circle at 20% 20%, #ffd5a8, #a8c8ff 70%); border: 2px solid #999; border-radius: 16px; } /* guard:allow-raw-color — synthetic bench page */
  .c { background: linear-gradient(135deg, #ff9a9e, #fad0c4 45%, #a1c4fd); border: 2px solid #999; border-radius: 12px; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35); filter: blur(4px); } /* guard:allow-raw-color — synthetic bench page */`,
} as const;
type SweepStyle = keyof typeof STYLES;
const style = values.style ?? "none";
if (!Object.keys(STYLES).includes(style)) {
  throw new Error(
    `--style must be one of ${Object.keys(STYLES).join(", ")}, got ${style}`,
  );
}
const styleCss = STYLES[style as SweepStyle];
const uniqueImages = values["unique-images"];
const out = values.out;
if (!out) throw new Error("--out is required");

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(buffer: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buffer) c = (crcTable[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function makePng(
  megapixels: number,
  seed = 0,
): {
  data: Buffer;
  width: number;
  height: number;
} {
  const pixels = Math.round(megapixels * 1_000_000);
  const width = Math.round(Math.sqrt((pixels * 4) / 3));
  const rows = Math.max(1, Math.round(pixels / width));
  const stride = 1 + width * 3;
  const raw = Buffer.alloc(stride * rows);
  for (let y = 0; y < rows; y += 1) {
    const base = y * stride;
    raw[base] = 0;
    for (let x = 0; x < width; x += 1) {
      const i = base + 1 + x * 3;
      const checker = ((x >> 7) + (y >> 7)) & 1 ? 24 : 0;
      raw[i] = ((x * 255) / width + checker) & 255;
      raw[i + 1] = ((y * 255) / rows + checker) & 255;
      raw[i + 2] = (((x + y) * 255) / (width + rows)) & 255;
    }
  }
  if (seed > 0) {
    if (width * rows < 4)
      throw new Error("--unique-images needs an image of at least 4 pixels");
    for (let k = 0; k < 4; k += 1) {
      const y = Math.floor(k / width);
      raw[y * stride + 1 + (k - y * width) * 3] = (seed >>> (8 * k)) & 255;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(rows, 4);
  header[8] = 8;
  header[9] = 2;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return { data: png, width, height: rows };
}

const image =
  imageMp > 0
    ? (() => {
        const png = makePng(imageMp);
        return {
          ...png,
          url: `data:image/png;base64,${png.data.toString("base64")}`,
        };
      })()
    : null;

const uniqueImageHashes = new Set<string>();
function uniqueImageUrl(n: number): string {
  const data = makePng(imageMp, n + 1).data;
  const hash = createHash("sha1").update(data).digest("hex");
  if (uniqueImageHashes.has(hash))
    throw new Error(`--unique-images produced a duplicate image at index ${n}`);
  uniqueImageHashes.add(hash);
  return `data:image/png;base64,${data.toString("base64")}`;
}

const WORDS =
  "the of and a to in is that it was for on are as with his they at be this from have or by one had not but what all were when we there can an your which their said if do will each about how up out them then she many some so these would other into has more her two like him see time could no make than first been its who now people my made over did down only way find use may water long little very after words called just where most know get through back much before go good new write our me man too any day same right look think also around another came come work three word must because does part even place well such here take why things help put years different away again off went old number great tell men say small every found still between name should home big give air line set own under read last never us left end along while might next sound below saw something thought both few those always looked show large often together asked house world going want school important until form food keep children feet land side without boy once animals life enough took sometimes four head above kind began almost live page got earth need far hand high year mother light country father let night picture being study second soon story since white ever paper hard near sentence better best across during today however sure knew try told young sun thing whole hear example heard several change answer room sea against top turned learn point city play toward five using himself usually".split(
    " ",
  );

function proseOfKb(kb: number): string {
  const target = Math.round(kb * 1024);
  let state = 0x2545f491;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  const paragraphs: string[] = [];
  let size = 0;
  while (size < target) {
    const sentences: string[] = [];
    const count = 3 + Math.floor(next() * 5);
    for (let s = 0; s < count; s += 1) {
      const words: string[] = [];
      const length = 6 + Math.floor(next() * 14);
      for (let w = 0; w < length; w += 1) {
        words.push(WORDS[Math.floor(next() * WORDS.length)] ?? "the");
      }
      const first = words[0] ?? "the";
      words[0] = first.charAt(0).toUpperCase() + first.slice(1);
      sentences.push(`${words.join(" ")}.`);
    }
    const paragraph = sentences.join(" ");
    paragraphs.push(paragraph);
    size += paragraph.length + 2;
  }
  return paragraphs.join("\n\n").slice(0, target);
}
const prose = textKb > 0 ? proseOfKb(textKb) : "";

function id(prefix: string, n: number): string {
  return `${prefix}${n.toString(36).padStart(6, "0")}`;
}

function screenHtml(index: number): string {
  const sections = Math.max(1, Math.ceil(dom / 50));
  const nodes: string[] = [];
  let emitted = 0;
  for (let s = 0; s < sections && emitted < dom; s += 1) {
    const inner: string[] = [];
    for (let c = 0; c < 49 && emitted + 1 < dom; c += 1) {
      inner.push(`<p class="c">Item ${index}.${s}.${c} lorem ipsum dolor</p>`);
      emitted += 1;
    }
    nodes.push(`<section class="s">${inner.join("")}</section>`);
    emitted += 1;
  }
  const images = image
    ? Array.from(
        { length: imagesPerScreen },
        (_, n) =>
          `<img class="big" alt="" width="${image.width}" height="${image.height}" src="${uniqueImages ? uniqueImageUrl((index - 1) * imagesPerScreen + n) : image.url}" data-n="${n}">`,
      ).join("")
    : "";
  const doc =
    prose && index <= textScreens ? `<div class="doc">${prose}</div>` : "";
  const script =
    loops > 0
      ? `<script>
(function () {
  var el = document.getElementById("spin");
  var n = ${loops};
  for (var i = 0; i < n; i += 1) {
    (function (k) {
      var t = 0;
      function step() {
        t += 1;
        el.style.setProperty("--p" + k, String(t % 360));
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    })(i);
  }
})();
</script>`
      : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${BASELINE.width}, initial-scale=1">
<title>Sweep screen ${index}</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; width: ${BASELINE.width}px; height: ${height}px; overflow: hidden; background: #f6f6f4; font: 14px/1.4 system-ui, sans-serif; color: #222; } /* guard:allow-raw-color — synthetic bench page */
  .s { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; padding: 8px; border-bottom: 1px solid #ddd; } /* guard:allow-raw-color — synthetic bench page */
  .c { margin: 0; padding: 4px; background: #fff; border: 1px solid #e3e3e0; border-radius: 4px; } /* guard:allow-raw-color — synthetic bench page */
  .big { display: block; width: 100%; height: auto; }${styleCss}
${prose ? `  .doc { margin: 8px; white-space: pre-wrap; font: 16px/1.5 Georgia, serif; }\n` : ""}  #spin { position: fixed; top: 0; left: 0; width: 8px; height: 8px; }
</style>
</head>
<body>
<h1 style="margin:8px">Screen ${index}</h1>
<div id="spin"></div>
${nodes.join("\n")}
${images}${doc ? `\n${doc}` : ""}
${script}
</body>
</html>`;
}

const boardHtml = `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="UTF-8">
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body { background: transparent; } /* guard:allow-raw-color — synthetic bench page */
  body { margin: 0; position: relative; overflow: visible; }
</style>
</head>
<body>
</body>
</html>`;

const columns = screens < 4 ? 1 : Math.ceil(Math.sqrt(screens));
const MIN_BOARD_HEIGHT = 30_000;
const rowCount = Math.ceil(screens / columns);
const rowGap = Math.max(
  BASELINE.gap,
  Math.ceil((MIN_BOARD_HEIGHT - rowCount * height) / Math.max(1, rowCount - 1)),
);
const files: {
  id: string;
  filename: string;
  content: string;
  fileType: string;
}[] = [
  {
    id: id("b", 0),
    filename: "__board__.html",
    content: boardHtml,
    fileType: "html",
  },
];
const canvasFrames: Record<string, Record<string, number>> = {};
const screenMetadata: Record<string, Record<string, unknown>> = {};
for (let i = 0; i < screens; i += 1) {
  const fileId = id("s", i + 1);
  files.push({
    id: fileId,
    filename: `screen-${String(i + 1).padStart(4, "0")}.html`,
    content: screenHtml(i + 1),
    fileType: "html",
  });
  canvasFrames[fileId] = {
    x: (i % columns) * (BASELINE.width + BASELINE.gap),
    y: Math.floor(i / columns) * (height + rowGap),
    width: BASELINE.width,
    height,
    z: 0,
  };
  screenMetadata[fileId] = {
    width: BASELINE.width,
    height,
    heightMode: "fixed",
    heightPinned: true,
    breakpointWidths: [],
  };
}

const title =
  values.title ??
  `Sweep screens=${screens} dom=${dom} height=${height} imageMp=${imageMp} loops=${loops}${style === "none" ? "" : ` style=${style}`}${uniqueImages ? " unique-images" : ""}${textKb > 0 ? ` textKb=${textKb} textScreens=${textScreens}` : ""}`;
const data = {
  boardFileId: id("b", 0),
  boardObjects: null,
  fileCount: files.length - 1,
  canvasFrames,
  screenMetadata,
  localhostScreens: {},
  designVariantSets: {},
};

mkdirSync(dirname(out), { recursive: true });
writeFileSync(
  out,
  JSON.stringify({
    id: null,
    title,
    projectType: "prototype",
    data: JSON.stringify(data),
    files,
  }),
);
console.log(
  `${out}: ${screens} screens, ${dom} dom/screen, ${height}px tall, image ${imageMp}MP${image ? ` (${image.width}x${image.height}, ${Math.round(image.data.length / 1024)} KiB png)` : ""}, ${loops} rAF loops/screen${style === "none" ? "" : `, style ${style}`}${uniqueImages ? ", unique images" : ""}${textKb > 0 ? `, ${textKb} KB text in ${textScreens} screens` : ""}`,
);
