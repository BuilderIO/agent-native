import { statSync } from "node:fs";
import path from "node:path";

import type { Browser, Page } from "playwright";

const origin = "https://storybook.test";
export async function storyPage(browser: Browser, directory: string) {
  const root = path.resolve(directory);
  const errors: string[] = [];
  const page = await browser.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (!response.ok()) errors.push(response.status() + " " + response.url());
  });
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const file = path.resolve(root, "." + decodeURIComponent(url.pathname));
    if (
      url.origin !== origin ||
      !file.startsWith(root + path.sep) ||
      !statSync(file, { throwIfNoEntry: false })?.isFile()
    ) {
      return route.fulfill({ status: 404, body: "Not found" });
    }
    await route.fulfill({ path: file });
  });
  return { page, errors };
}

export async function story(page: Page, id: string, globals = "") {
  await page.goto(
    origin +
      "/iframe.html?viewMode=story&embed=true&id=" +
      id +
      "&globals=" +
      globals,
  );
  await page.locator("[data-storybook-stage]").waitFor();
}
