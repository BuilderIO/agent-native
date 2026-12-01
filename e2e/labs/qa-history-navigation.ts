import type { Page } from "@playwright/test";

export async function runQaHistoryNavigation(
  page: Page,
  direction: "back" | "forward",
): Promise<void> {
  if (direction === "back") {
    await page.goBack({ waitUntil: "domcontentloaded" });
  } else {
    await page.goForward({ waitUntil: "domcontentloaded" });
  }
}
