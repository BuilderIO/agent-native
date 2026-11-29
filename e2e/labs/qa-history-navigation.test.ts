import assert from "node:assert/strict";
import test from "node:test";

import { chromium } from "@playwright/test";

import { runQaHistoryNavigation } from "./qa-history-navigation.ts";

await test("Back and Forward restore same-document selection and modal state", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route("http://history.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><title>History fixture</title>
          <button id="select">Select event</button>
          <button id="open">Open details</button>
          <output id="selection"></output><div role="dialog" hidden>Details</div>
          <script>
            const render = () => {
              document.querySelector('#selection').textContent = history.state?.selected ?? 'none';
              document.querySelector('[role=dialog]').hidden = !history.state?.open;
            };
            history.replaceState({selected: 'none', open: false}, '', location.href);
            document.querySelector('#select').onclick = () => {
              history.pushState({selected: 'event', open: false}, '', '?event=event');
              render();
            };
            document.querySelector('#open').onclick = () => {
              history.pushState({selected: 'event', open: true}, '', location.href);
              render();
            };
            addEventListener('popstate', render);
            render();
          </script>`,
      }),
    );
    await page.goto("http://history.test/home");
    await page.locator("#select").click();
    await page.locator("#open").click();
    const eventUrl = page.url();
    assert.equal(await page.getByRole("dialog").isVisible(), true);

    const modalBack = await runQaHistoryNavigation(page, "back");
    assert.deepEqual(modalBack, { from: eventUrl, to: eventUrl });
    assert.equal(page.url(), eventUrl);
    assert.equal(await page.locator("#selection").textContent(), "event");
    assert.equal(await page.getByRole("dialog").isVisible(), false);

    const selectionBack = await runQaHistoryNavigation(page, "back");
    assert.deepEqual(selectionBack, {
      from: eventUrl,
      to: "http://history.test/home",
    });
    assert.equal(page.url(), "http://history.test/home");
    assert.equal(await page.locator("#selection").textContent(), "none");
    assert.equal(await page.getByRole("dialog").isVisible(), false);

    await runQaHistoryNavigation(page, "forward");
    assert.equal(page.url(), eventUrl);
    assert.equal(await page.locator("#selection").textContent(), "event");
    assert.equal(await page.getByRole("dialog").isVisible(), false);

    await runQaHistoryNavigation(page, "forward");
    assert.equal(page.url(), eventUrl);
    assert.equal(await page.locator("#selection").textContent(), "event");
    assert.equal(await page.getByRole("dialog").isVisible(), true);
  } finally {
    await browser.close();
  }
});
