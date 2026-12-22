import type { Page } from "@playwright/test";

import type { CanvasBenchAction } from "../lib.ts";

const FRAME_SELECTOR = "iframe[data-design-preview-iframe]";

function readDesignRequests(page: Page) {
  return page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter(
        (entry): entry is PerformanceResourceTiming =>
          entry instanceof PerformanceResourceTiming &&
          new URL(entry.name).pathname.endsWith("/actions/get-design"),
      )
      .map((entry) => ({
        bytes: entry.decodedBodySize,
        path: new URL(entry.name).search,
        status: entry.responseStatus,
      })),
  );
}

const action: CanvasBenchAction = {
  name: "present-load",
  ownsNavigation: true,
  async run(ctx) {
    if (ctx.screenCount < 2) ctx.fail("Present requires at least two screens");
    const { page } = ctx;
    const url = new URL(ctx.designUrl);
    url.pathname = url.pathname.replace(/\/design\/([^/]+)$/, "/present/$1");
    await page.addInitScript(() =>
      performance.setResourceTimingBufferSize(2_000),
    );
    await page.goto(url.href, { waitUntil: "domcontentloaded" });

    const frame = page.locator(FRAME_SELECTOR);
    const body = page.frameLocator(FRAME_SELECTOR).locator("body");
    const getRenderedScreen = async () => {
      await page
        .locator(`${FRAME_SELECTOR}[data-bench-loaded]`)
        .waitFor({ timeout: 60_000 });
      await body.waitFor({ state: "visible", timeout: 60_000 });
      return page.evaluate(() => performance.now());
    };
    const firstScreenAt = await getRenderedScreen();
    const firstTitle = await frame.getAttribute("title");
    const firstRequests = await readDesignRequests(page);
    if (!firstTitle || !firstRequests.some(({ bytes }) => bytes > 0)) {
      ctx.fail(
        `first screen or get-design response missing: ${JSON.stringify(firstRequests)}`,
      );
    }

    await ctx.sampler.start();
    await frame.evaluate((element) =>
      element.removeAttribute("data-bench-loaded"),
    );
    const advanceAt = await page.evaluate(() => performance.now());
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(
      ({ selector, title }) => {
        const screen = document.querySelector(selector);
        return screen && screen.getAttribute("title") !== title;
      },
      { selector: FRAME_SELECTOR, title: firstTitle },
    );
    const secondScreenAt = await getRenderedScreen();
    const sampled = await ctx.sampler.stop();

    const requests = await readDesignRequests(page);
    if (requests.some(({ status }) => status < 200 || status >= 300)) {
      ctx.fail(`failed get-design response: ${JSON.stringify(requests)}`);
    }
    const bytes = (entries: typeof requests) =>
      entries.reduce((total, entry) => total + entry.bytes, 0);
    return {
      ...sampled,
      extra: {
        firstScreenMs: firstScreenAt,
        nextScreenMs: secondScreenAt - advanceAt,
        firstScreenResponseBytes: bytes(firstRequests),
        nextScreenResponseBytes: bytes(requests.slice(firstRequests.length)),
        maxResponseBytes: Math.max(...requests.map((entry) => entry.bytes)),
        requests,
      },
    };
  },
};

export default action;
