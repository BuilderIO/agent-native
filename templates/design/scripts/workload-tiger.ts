import assert from "node:assert/strict";

import { chromium } from "@playwright/test";

/** Rebuilds the reference with one editable Design path per leaf while preserving authoring group order. */
export async function nativeTiger(reference: string, executablePath?: string) {
  const browser = await chromium.launch({
    channel: "chromium",
    executablePath,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 512, height: 512 },
      deviceScaleFactor: 1,
    });
    await page.addInitScript("globalThis.__name = (fn) => fn");
    await page.goto("about:blank");
    await page.evaluate("globalThis.__name=(fn)=>fn");
    const shell = (body: string) =>
      "<html><style>body{margin:0;background:white;width:512px;height:512px}body>svg{display:block;width:512px;height:512px}</style><body>" +
      body +
      "</body></html>";
    await page.setContent(shell(reference.slice(reference.indexOf("<svg"))));
    const original = await page.screenshot();
    const result = await page.evaluate(() => {
      const root = document.querySelector("svg")!,
        scale = root.viewBox.baseVal.width / 512;
      let paths = 0,
        groups = 0,
        maxDepth = 0;
      function visit(
        node: Element,
        depth: number,
      ): HTMLElement | SVGSVGElement {
        if (node.localName === "g") {
          const layer = document.createElement("div");
          groups++;
          maxDepth = Math.max(maxDepth, depth);
          layer.setAttribute(
            "data-agent-native-node-id",
            "tiger-group-" + groups,
          );
          layer.setAttribute(
            "data-agent-native-layer-name",
            "Tiger group " + groups,
          );
          layer.setAttribute("data-an-primitive", "group");
          layer.setAttribute("data-an-group", "");
          layer.style.cssText = "position:absolute;inset:0";
          for (const child of node.children)
            layer.append(visit(child, depth + 1));
          return layer;
        }
        if (node.localName !== "path")
          throw Error("Unexpected Tiger element " + node.localName);
        const box = node.getBoundingClientRect(),
          margin = 2;
        const x = Math.floor(box.x) - margin,
          y = Math.floor(box.y) - margin,
          w = Math.ceil(box.right) + margin - x,
          h = Math.ceil(box.bottom) + margin - y;
        const svg = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "svg",
        );
        paths++;
        svg.setAttribute(
          "data-agent-native-node-id",
          paths === 1 ? "bench-sample" : "tiger-path-" + paths,
        );
        if (paths === 1) svg.id = "bench-sample";
        svg.setAttribute(
          "data-agent-native-layer-name",
          paths === 1 ? "Workload sample" : "Tiger path " + paths,
        );
        svg.setAttribute("data-an-primitive", "path");
        svg.setAttribute("data-benchmark-shapes", "");
        svg.setAttribute(
          "viewBox",
          [x * scale, y * scale, w * scale, h * scale].join(" "),
        );
        svg.setAttribute("preserveAspectRatio", "none");
        svg.style.cssText =
          "position:absolute;left:" +
          x +
          "px;top:" +
          y +
          "px;width:" +
          w +
          "px;height:" +
          h +
          "px;overflow:visible";
        let part = node.cloneNode(true) as Element;
        part.removeAttribute("id");
        for (
          let ancestor: Element | null = node.parentElement;
          ancestor && ancestor !== root;
          ancestor = ancestor.parentElement
        ) {
          const group = ancestor.cloneNode(false) as Element;
          group.removeAttribute("id");
          group.append(part);
          part = group;
        }
        svg.append(part);
        return svg;
      }
      const container = document.createElement("div");
      for (const child of root.children) container.append(visit(child, 1));
      return { markup: container.innerHTML, paths, groups, maxDepth };
    });
    assert.equal(result.groups, 241);
    assert.equal(result.paths, 240);
    await page.setContent(shell(result.markup));
    const candidate = await page.screenshot();
    const quality = await page.evaluate(
      async ([a, b]) => {
        async function rgba(encoded: string) {
          const img = new Image();
          img.src = "data:image/png;base64," + encoded;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = 512;
          canvas.height = 512;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, 512, 512).data;
        }
        const left = await rgba(a),
          right = await rgba(b);
        let sum = 0,
          strong = 0;
        for (let i = 0; i < left.length; i += 4) {
          let max = 0;
          for (let j = 0; j < 3; j++) {
            const delta = left[i + j] - right[i + j];
            sum += delta * delta;
            max = Math.max(max, Math.abs(delta));
          }
          if (max > 16) strong++;
        }
        return {
          rmse: Math.sqrt(sum / (512 * 512 * 3)),
          strongPixelFraction: strong / (512 * 512),
        };
      },
      [original.toString("base64"), candidate.toString("base64")],
    );
    assert.ok(
      quality.rmse <= 3 && quality.strongPixelFraction <= 0.01,
      JSON.stringify(quality),
    );
    return { ...result, quality };
  } finally {
    await browser.close();
  }
}
