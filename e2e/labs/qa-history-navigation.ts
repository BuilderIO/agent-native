import type { Page } from "@playwright/test";

export async function runQaHistoryNavigation(
  page: Page,
  direction: "back" | "forward",
): Promise<{ from: string; to: string }> {
  const from = page.url();
  if (direction === "back") {
    await page.goBack({ waitUntil: "domcontentloaded" });
  } else {
    await page.goForward({ waitUntil: "domcontentloaded" });
  }
  return { from, to: page.url() };
}
