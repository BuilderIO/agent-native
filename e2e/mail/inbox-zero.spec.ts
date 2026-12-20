import { expect, test } from "@playwright/test";

// With an empty local Mail dev profile, run
// MAIL_TEST_PORT=5173 pnpm exec playwright test e2e/mail/inbox-zero.spec.ts
const base = `http://127.0.0.1:${Number(process.env.MAIL_TEST_PORT ?? 5173)}`;

test("an empty inbox leaves the docked sidebar clickable", async ({ page }) => {
  const login = await page.request.post(
    `${base}/_agent-native/auth/local-dev`,
    {
      headers: { Origin: base },
      data: {},
    },
  );
  expect(login.ok()).toBe(true);
  await page.route("**/_agent-native/google/status*", (route) =>
    route.fulfill({
      json: { connected: true, accounts: [{ email: "reader@example.test" }] },
    }),
  );
  await page.route("**/actions/get-mail-preferences*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), aiSetupCompleted: true },
    });
  });
  await page.route("https://images.unsplash.com/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
    }),
  );

  await page.goto(`${base}/inbox`, { waitUntil: "domcontentloaded" });
  await expect(page.getByText("You've hit Inbox Zero")).toBeVisible({
    timeout: 12000,
  });
  await page.getByRole("link", { name: "Snoozed" }).click({ timeout: 5000 });
  await expect(page).toHaveURL(`${base}/snoozed`);
  await expect(page.locator("header nav")).toHaveText("Snoozed");
});
