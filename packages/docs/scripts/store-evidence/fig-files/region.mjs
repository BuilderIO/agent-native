import fs from "node:fs";

import {
  parseFigFile,
  documentThumbnailSubject,
} from "@open-pencil/core/io/formats/fig";

import { getCanvasKit } from "./node_modules/@open-pencil/core/dist/canvaskit.js";
import { renderRegionToImage } from "./node_modules/@open-pencil/core/dist/io/formats/raster/region.js";
const read = (p) => JSON.parse(fs.readFileSync(p));
const ck = await getCanvasKit();
for (let row of read("manifest.json").filter((r) => r["thumbnail.png"])) {
  try {
    const t = performance.now(),
      graph = await parseFigFile(
        Uint8Array.from(fs.readFileSync(row.file)).buffer,
        { populate: "all" },
      );
    const meta = read(row["meta.json"]).client_meta,
      { x, y, width, height } = meta.render_coordinates;
    const scale =
      Math.max(meta.thumbnail_size.width, meta.thumbnail_size.height) /
      Math.max(width, height);
    const pages = graph.getPages(),
      subject = documentThumbnailSubject(graph);
    const index =
      {
        "grida-components": 3,
        "open-pencil-slots": 1,
        "open-pencil-variable-override-precedence": 1,
      }[row.id] ?? 0;
    const page = pages[index];
    const info = {
      page: page.name,
      index,
      subject,
      scale,
      parseMs: performance.now() - t,
    };
    const png = await renderRegionToImage(
      ck,
      graph,
      page.id,
      { minX: x, minY: y, maxX: x + width, maxY: y + height },
      scale,
      { pageColor: meta.background_color },
    );
    info.totalMs = performance.now() - t;
    fs.writeFileSync("matched/" + row.id + ".OpenPencil.png", png);
    fs.writeFileSync(
      "matched/" + row.id + ".OpenPencil.json",
      JSON.stringify(info),
    );
    console.log(row.id, info.page, subject);
  } catch (e) {
    console.error(row.id, e);
    throw e;
  }
}
