import { chromium, type Page } from "@playwright/test";
import { describe, expect, it } from "vitest";

import { animationPauseBridgeScript } from "../../../../.generated/bridge/animation-pause.generated";

const PAGE = `<!doctype html><html><head><style>
  @keyframes spin { to { transform: rotate(360deg) } }
  .spin { animation: spin 1s linear infinite }
</style></head><body>
  <div id="loop" class="spin" style="width:20px;height:20px"></div>
  <svg id="playing" width="20" height="20"><rect width="10" height="10">
    <animate attributeName="x" from="0" to="10" dur="30s" repeatCount="indefinite" />
  </rect></svg>
  <svg id="scrubber" width="20" height="20"><rect width="10" height="10">
    <animate attributeName="x" from="0" to="10" dur="30s" repeatCount="indefinite" />
  </rect></svg>
</body></html>`;

async function withPage(run: (page: Page) => Promise<void>) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(PAGE);
    await page.addScriptTag({ content: animationPauseBridgeScript });
    await run(page);
  } finally {
    await browser.close();
  }
}

const setPaused = (page: Page, paused: boolean) =>
  page.evaluate((paused) => {
    window.postMessage({ type: "set-animations-paused", paused }, "*");
    return new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  }, paused);

const state = (page: Page) =>
  page.evaluate(() => {
    const byId = (id: string) => {
      const element = document.getElementById(id);
      if (!element) throw new Error(`#${id} is missing`);
      return element;
    };
    return {
      css: getComputedStyle(byId("loop")).animationPlayState,
      playing: (byId("playing") as unknown as SVGSVGElement).animationsPaused(),
      scrubber: (
        byId("scrubber") as unknown as SVGSVGElement
      ).animationsPaused(),
    };
  });

describe("animation pause bridge", () => {
  it("pauses and resumes CSS and SVG animations", async () => {
    await withPage(async (page) => {
      await setPaused(page, true);
      expect(await state(page)).toEqual({
        css: "paused",
        playing: true,
        scrubber: true,
      });
      await setPaused(page, false);
      expect(await state(page)).toEqual({
        css: "running",
        playing: false,
        scrubber: false,
      });
    });
  });

  it("keeps an SVG the page paused itself paused after a resume", async () => {
    await withPage(async (page) => {
      await page.evaluate(() =>
        (
          document.getElementById("scrubber") as unknown as SVGSVGElement
        ).pauseAnimations(),
      );
      await setPaused(page, true);
      await setPaused(page, false);
      expect(await state(page)).toEqual({
        css: "running",
        playing: false,
        scrubber: true,
      });
    });
  });
});
