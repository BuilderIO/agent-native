import type { Page } from "@playwright/test";

export const hydratedControlProbe = (selector: string): boolean => {
  const control = document.querySelector(selector);
  return (
    control !== null &&
    Object.keys(control).some((key) => key.startsWith("__reactProps$"))
  );
};

export async function waitUntilHydrated(
  page: Pick<Page, "waitForFunction">,
  selector: string,
  timeout = 30_000,
): Promise<void> {
  await page.waitForFunction(hydratedControlProbe, selector, { timeout });
}
